// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
/// @notice Freely mintable test token; no monetary value. Never a production stablecoin.
contract DemoUSD is ERC20 {
    constructor() ERC20("InvoiceGuard Demo USD", "igUSD") { _mint(msg.sender, 100_000 * 10**6); }
    function decimals() public pure override returns(uint8) { return 6; }
    function faucet() external { _mint(msg.sender, 10_000 * 10**6); }
}
