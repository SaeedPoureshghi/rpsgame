// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Rock-Paper-Scissors duel using commit-reveal
/// @notice The creator commits to a hidden move, the joiner answers openly,
///         then the creator reveals. Winnings are pulled with `withdraw`.
///         The protocol takes 5% of the pot when there is a winner. Draws and
///         cancellations refund in full.
contract RockPaperScissors {
    enum Move { None, Rock, Paper, Scissors }
    enum State { None, Open, Joined, Settled, Cancelled }

    struct Game {
        address creator;
        address joiner;
        address invited; // zero address means anyone may join
        address winner; // zero address means draw or not settled
        uint256 stake; // per player, in wei
        bytes32 commitment;
        bytes32 nonce; // lets the creator re-derive the salt
        uint64 revealDeadline;
        Move creatorMove; // None after a settled game means it was forfeited
        Move joinerMove;
        State state;
    }

    /// @notice Protocol fee on a won pot, in basis points (500 = 5%).
    uint256 public constant FEE_BPS = 500;

    /// @notice Credited with the fee; collects it with `withdraw` like any player.
    address public immutable feeRecipient;

    /// @notice Seconds the creator has to reveal after someone joins.
    uint256 public immutable revealWindow;

    uint256 public gameCount;
    mapping(uint256 => Game) private games;
    mapping(address => uint256) public balances;

    event GameCreated(uint256 indexed id, address indexed creator, address indexed invited, uint256 stake);
    event GameJoined(uint256 indexed id, address indexed joiner, Move move, uint256 revealDeadline);
    event GameSettled(uint256 indexed id, address indexed winner, Move creatorMove, Move joinerMove);
    event GameCancelled(uint256 indexed id);
    event FeeCharged(uint256 indexed id, uint256 amount);
    event Withdrawal(address indexed player, uint256 amount);

    error WrongState();
    error NotCreator();
    error NotInvited();
    error OwnGame();
    error WrongStake();
    error ZeroStake();
    error InvalidMove();
    error EmptyCommitment();
    error BadReveal();
    error DeadlinePassed();
    error DeadlineNotPassed();
    error NothingToWithdraw();
    error TransferFailed();

    constructor(uint256 _revealWindow, address _feeRecipient) {
        require(_revealWindow > 0, "window is zero");
        require(_feeRecipient != address(0), "fee recipient is zero");
        revealWindow = _revealWindow;
        feeRecipient = _feeRecipient;
    }

    /// @notice The hash a creator must submit. Bound to chain, contract and creator
    ///         so a commitment cannot be replayed by someone else.
    function commitmentFor(address creator, Move move, bytes32 salt) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), creator, move, salt));
    }

    function createGame(bytes32 commitment, bytes32 nonce, address invited) external payable returns (uint256 id) {
        if (commitment == bytes32(0)) revert EmptyCommitment();
        if (invited == msg.sender) revert OwnGame();
        if (msg.value == 0) revert ZeroStake();

        id = ++gameCount;
        Game storage g = games[id];
        g.creator = msg.sender;
        g.invited = invited;
        g.stake = msg.value;
        g.commitment = commitment;
        g.nonce = nonce;
        g.state = State.Open;

        emit GameCreated(id, msg.sender, invited, msg.value);
    }

    function joinGame(uint256 id, Move move) external payable {
        Game storage g = games[id];
        if (g.state != State.Open) revert WrongState();
        if (msg.sender == g.creator) revert OwnGame();
        if (g.invited != address(0) && msg.sender != g.invited) revert NotInvited();
        if (msg.value != g.stake) revert WrongStake();
        if (move == Move.None) revert InvalidMove();

        g.joiner = msg.sender;
        g.joinerMove = move;
        g.revealDeadline = uint64(block.timestamp + revealWindow);
        g.state = State.Joined;

        emit GameJoined(id, msg.sender, move, g.revealDeadline);
    }

    function reveal(uint256 id, Move move, bytes32 salt) external {
        Game storage g = games[id];
        if (g.state != State.Joined) revert WrongState();
        if (msg.sender != g.creator) revert NotCreator();
        if (block.timestamp > g.revealDeadline) revert DeadlinePassed();
        if (move == Move.None) revert InvalidMove();
        if (commitmentFor(msg.sender, move, salt) != g.commitment) revert BadReveal();

        g.creatorMove = move;
        g.state = State.Settled;

        // 0 draw, 1 creator wins, 2 joiner wins
        uint256 result = (uint256(move) + 3 - uint256(g.joinerMove)) % 3;
        if (result == 0) {
            balances[g.creator] += g.stake;
            balances[g.joiner] += g.stake;
        } else {
            _payWinner(id, g, result == 1 ? g.creator : g.joiner);
        }

        emit GameSettled(id, g.winner, move, g.joinerMove);
    }

    /// @notice If the creator does not reveal in time, the joiner takes the pot.
    ///         Anyone may call; the funds only ever go to the joiner.
    function claimTimeout(uint256 id) external {
        Game storage g = games[id];
        if (g.state != State.Joined) revert WrongState();
        if (block.timestamp <= g.revealDeadline) revert DeadlineNotPassed();

        g.state = State.Settled;
        _payWinner(id, g, g.joiner);

        emit GameSettled(id, g.joiner, Move.None, g.joinerMove);
    }

    function cancelGame(uint256 id) external {
        Game storage g = games[id];
        if (g.state != State.Open) revert WrongState();
        if (msg.sender != g.creator) revert NotCreator();

        g.state = State.Cancelled;
        balances[g.creator] += g.stake;

        emit GameCancelled(id);
    }

    function withdraw() external {
        uint256 amount = balances[msg.sender];
        if (amount == 0) revert NothingToWithdraw();
        balances[msg.sender] = 0;

        emit Withdrawal(msg.sender, amount);
        (bool ok, ) = msg.sender.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function _payWinner(uint256 id, Game storage g, address winner) private {
        uint256 pot = g.stake * 2;
        uint256 fee = (pot * FEE_BPS) / 10_000;

        g.winner = winner;
        balances[winner] += pot - fee;
        balances[feeRecipient] += fee;

        emit FeeCharged(id, fee);
    }

    function getGame(uint256 id) external view returns (Game memory) {
        return games[id];
    }

    /// @notice Up to `count` games with ids `start`, `start + 1`, ... Ids begin at 1.
    function getGames(uint256 start, uint256 count) external view returns (Game[] memory page) {
        if (start == 0 || start > gameCount) return new Game[](0);
        uint256 available = gameCount - start + 1;
        if (count > available) count = available;
        page = new Game[](count);
        for (uint256 i = 0; i < count; i++) {
            page[i] = games[start + i];
        }
    }
}
