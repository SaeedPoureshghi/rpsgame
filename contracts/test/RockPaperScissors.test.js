const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const ROCK = 1, PAPER = 2, SCISSORS = 3;
const OPEN = 1n, JOINED = 2n, SETTLED = 3n, CANCELLED = 4n;
const WINDOW = 3600;
const STAKE = ethers.parseEther("0.01");
const FEE = (STAKE * 2n * 5n) / 100n;
const PRIZE = STAKE * 2n - FEE;
const SALT = ethers.id("salt");
const NONCE = ethers.id("nonce");
const ZERO = ethers.ZeroAddress;

describe("RockPaperScissors", function () {
  async function deploy() {
    const [alice, bob, carol, treasury] = await ethers.getSigners();
    const game = await ethers.deployContract("RockPaperScissors", [WINDOW, treasury.address]);
    return { game, alice, bob, carol, treasury };
  }

  async function create(game, creator, move, { stake = STAKE, invited = ZERO } = {}) {
    const commitment = await game.commitmentFor(creator.address, move, SALT);
    await game.connect(creator).createGame(commitment, NONCE, invited, { value: stake });
    return game.gameCount();
  }

  async function joined() {
    const ctx = await loadFixture(deploy);
    const id = await create(ctx.game, ctx.alice, ROCK);
    await ctx.game.connect(ctx.bob).joinGame(id, PAPER, { value: STAKE });
    return { ...ctx, id };
  }

  it("matches the commitment encoding used by the web app", async function () {
    const { game, alice } = await loadFixture(deploy);
    const { chainId } = await ethers.provider.getNetwork();
    const expected = ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ["uint256", "address", "address", "uint8", "bytes32"],
        [chainId, await game.getAddress(), alice.address, ROCK, SALT],
      ),
    );
    expect(await game.commitmentFor(alice.address, ROCK, SALT)).to.equal(expected);
  });

  describe("outcomes", function () {
    const names = { 1: "rock", 2: "paper", 3: "scissors" };
    const beats = { [ROCK]: SCISSORS, [PAPER]: ROCK, [SCISSORS]: PAPER };

    for (const a of [ROCK, PAPER, SCISSORS]) {
      for (const b of [ROCK, PAPER, SCISSORS]) {
        it(`${names[a]} vs ${names[b]}`, async function () {
          const { game, alice, bob, treasury } = await loadFixture(deploy);
          const id = await create(game, alice, a);
          await game.connect(bob).joinGame(id, b, { value: STAKE });
          await game.connect(alice).reveal(id, a, SALT);

          const winner = a === b ? ZERO : beats[a] === b ? alice.address : bob.address;
          const g = await game.getGame(id);
          expect(g.state).to.equal(SETTLED);
          expect(g.winner).to.equal(winner);
          expect(await game.balances(alice.address)).to.equal(
            winner === ZERO ? STAKE : winner === alice.address ? PRIZE : 0n,
          );
          expect(await game.balances(bob.address)).to.equal(
            winner === ZERO ? STAKE : winner === bob.address ? PRIZE : 0n,
          );
          expect(await game.balances(treasury.address)).to.equal(winner === ZERO ? 0n : FEE);
        });
      }
    }
  });

  describe("create and join", function () {
    it("stores an open game", async function () {
      const { game, alice } = await loadFixture(deploy);
      const id = await create(game, alice, ROCK);
      const g = await game.getGame(id);
      expect(g.state).to.equal(OPEN);
      expect(g.creator).to.equal(alice.address);
      expect(g.stake).to.equal(STAKE);
      expect(g.nonce).to.equal(NONCE);
    });

    it("rejects free games", async function () {
      const { game } = await loadFixture(deploy);
      await expect(game.createGame(SALT, NONCE, ZERO)).to.be.revertedWithCustomError(game, "ZeroStake");
    });

    it("rejects an empty commitment and self invites", async function () {
      const { game, alice } = await loadFixture(deploy);
      await expect(game.createGame(ethers.ZeroHash, NONCE, ZERO, { value: STAKE })).to.be.revertedWithCustomError(game, "EmptyCommitment");
      await expect(game.createGame(SALT, NONCE, alice.address, { value: STAKE })).to.be.revertedWithCustomError(game, "OwnGame");
    });

    it("rejects the creator, a wrong stake and an empty move", async function () {
      const { game, alice, bob } = await loadFixture(deploy);
      const id = await create(game, alice, ROCK);
      await expect(game.connect(alice).joinGame(id, PAPER, { value: STAKE })).to.be.revertedWithCustomError(game, "OwnGame");
      await expect(game.connect(bob).joinGame(id, PAPER, { value: 1n })).to.be.revertedWithCustomError(game, "WrongStake");
      await expect(game.connect(bob).joinGame(id, 0, { value: STAKE })).to.be.revertedWithCustomError(game, "InvalidMove");
    });

    it("only lets the invited player join a private game", async function () {
      const { game, alice, bob, carol } = await loadFixture(deploy);
      const id = await create(game, alice, ROCK, { invited: bob.address });
      await expect(game.connect(carol).joinGame(id, PAPER, { value: STAKE })).to.be.revertedWithCustomError(game, "NotInvited");
      await game.connect(bob).joinGame(id, PAPER, { value: STAKE });
      expect((await game.getGame(id)).state).to.equal(JOINED);
    });

    it("rejects a second joiner and unknown ids", async function () {
      const { game, carol, id } = await joined();
      await expect(game.connect(carol).joinGame(id, ROCK, { value: STAKE })).to.be.revertedWithCustomError(game, "WrongState");
      await expect(game.connect(carol).joinGame(99, ROCK)).to.be.revertedWithCustomError(game, "WrongState");
    });
  });

  describe("reveal and timeout", function () {
    it("rejects a changed move, wrong salt or another caller", async function () {
      const { game, alice, bob, id } = await joined();
      await expect(game.reveal(id, SCISSORS, SALT)).to.be.revertedWithCustomError(game, "BadReveal");
      await expect(game.reveal(id, ROCK, NONCE)).to.be.revertedWithCustomError(game, "BadReveal");
      await expect(game.connect(bob).reveal(id, ROCK, SALT)).to.be.revertedWithCustomError(game, "NotCreator");
      expect(alice.address).to.equal((await game.getGame(id)).creator);
    });

    it("gives the joiner the pot after the deadline", async function () {
      const { game, bob, carol, treasury, id } = await joined();
      await expect(game.claimTimeout(id)).to.be.revertedWithCustomError(game, "DeadlineNotPassed");
      await time.increase(WINDOW + 1);
      await expect(game.reveal(id, ROCK, SALT)).to.be.revertedWithCustomError(game, "DeadlinePassed");
      await game.connect(carol).claimTimeout(id);
      expect(await game.balances(bob.address)).to.equal(PRIZE);
      expect(await game.balances(treasury.address)).to.equal(FEE);
      expect((await game.getGame(id)).creatorMove).to.equal(0n);
      await expect(game.claimTimeout(id)).to.be.revertedWithCustomError(game, "WrongState");
    });
  });

  describe("cancel and withdraw", function () {
    it("refunds a cancelled game", async function () {
      const { game, alice, bob } = await loadFixture(deploy);
      const id = await create(game, alice, ROCK);
      await expect(game.connect(bob).cancelGame(id)).to.be.revertedWithCustomError(game, "NotCreator");
      await game.cancelGame(id);
      expect((await game.getGame(id)).state).to.equal(CANCELLED);
      await expect(game.withdraw()).to.changeEtherBalances([alice, game], [STAKE, -STAKE]);
      await expect(game.withdraw()).to.be.revertedWithCustomError(game, "NothingToWithdraw");
    });

    it("cannot cancel once joined", async function () {
      const { game, id } = await joined();
      await expect(game.cancelGame(id)).to.be.revertedWithCustomError(game, "WrongState");
    });

    it("survives a reentrant withdraw", async function () {
      const { game, alice, bob } = await loadFixture(deploy);
      const attacker = await ethers.deployContract("Attacker", [await game.getAddress()]);
      const id = await create(game, alice, ROCK);
      await attacker.connect(bob).join(id, PAPER, { value: STAKE });
      await game.reveal(id, ROCK, SALT);
      await create(game, alice, ROCK); // extra funds in the contract to steal

      await expect(attacker.attack()).to.changeEtherBalances([attacker, game], [PRIZE, -PRIZE]);
      expect(await attacker.reentryBlocked()).to.equal(true);
    });
  });

  it("lets the fee recipient withdraw the fee", async function () {
    const { game, alice, treasury, id } = await joined();
    await game.connect(alice).reveal(id, ROCK, SALT);
    await expect(game.connect(treasury).withdraw()).to.changeEtherBalances([treasury, game], [FEE, -FEE]);
  });

  it("pages through games", async function () {
    const { game, alice } = await loadFixture(deploy);
    for (let i = 0; i < 3; i++) await create(game, alice, ROCK);
    expect((await game.getGames(1, 10)).length).to.equal(3);
    expect((await game.getGames(2, 1)).length).to.equal(1);
    expect((await game.getGames(4, 10)).length).to.equal(0);
    expect((await game.getGames(0, 10)).length).to.equal(0);
  });
});
