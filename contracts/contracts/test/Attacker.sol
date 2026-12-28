// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {RockPaperScissors} from "../RockPaperScissors.sol";

/// @dev Test helper: tries to re-enter `withdraw` while being paid.
contract Attacker {
    RockPaperScissors private immutable game;
    bool public reentryBlocked;

    constructor(RockPaperScissors _game) {
        game = _game;
    }

    function join(uint256 id, RockPaperScissors.Move move) external payable {
        game.joinGame{value: msg.value}(id, move);
    }

    function attack() external {
        game.withdraw();
    }

    receive() external payable {
        try game.withdraw() {} catch {
            reentryBlocked = true;
        }
    }
}
