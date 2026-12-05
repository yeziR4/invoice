// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Invoice-specific mandate downstream of a Bloxchain BasicAccount.
/// @dev The reviewer can approve exact invoices and manage vendor access, but cannot spend.
/// The governed account can spend, but cannot change the mandate or approve invoices.
contract InvoicePayments is ReentrancyGuard {
    using SafeERC20 for IERC20;
    address public immutable governedAccount;
    address public immutable reviewer;
    IERC20 public immutable token;
    uint256 public immutable autonomousLimit;
    uint256 public immutable perPaymentLimit;
    uint256 public immutable dailyLimit;
    bool public paused;
    mapping(address => bool) public approvedVendors;
    mapping(bytes32 => bool) public approvals;
    mapping(bytes32 => bool) public paidInvoices;
    mapping(uint256 => uint256) public dailySpent;

    error OnlyGovernedAccount();
    error OnlyReviewer();
    error InvalidConfiguration();
    error PaymentsPaused();
    error VendorNotApproved(address vendor);
    error AmountOutsideMandate(uint256 amount);
    error HumanApprovalRequired(bytes32 commitment);
    error InvoiceAlreadyPaid(bytes32 invoiceId);
    error DailyBudgetExceeded(uint256 remaining);

    event VendorUpdated(address indexed vendor, bool approved);
    event InvoiceApproved(bytes32 indexed commitment, address indexed reviewer);
    event InvoiceApprovalRevoked(bytes32 indexed commitment);
    event PauseChanged(bool paused);
    event InvoicePaid(bytes32 indexed invoiceId, address indexed vendor, uint256 amount, bytes32 commitment);

    constructor(address account_, address reviewer_, address token_, uint256 autoLimit_, uint256 paymentLimit_, uint256 dailyLimit_) {
        if (account_ == address(0) || reviewer_ == address(0) || token_ == address(0)
            || account_ == reviewer_ || token_.code.length == 0 || autoLimit_ == 0
            || autoLimit_ > paymentLimit_ || paymentLimit_ > dailyLimit_) revert InvalidConfiguration();
        governedAccount = account_;
        reviewer = reviewer_;
        token = IERC20(token_);
        autonomousLimit = autoLimit_;
        perPaymentLimit = paymentLimit_;
        dailyLimit = dailyLimit_;
    }

    modifier onlyReviewer() { if (msg.sender != reviewer) revert OnlyReviewer(); _; }

    function setVendor(address vendor, bool approved) external onlyReviewer {
        if (vendor == address(0)) revert InvalidConfiguration();
        approvedVendors[vendor] = approved;
        emit VendorUpdated(vendor, approved);
    }

    function setPaused(bool value) external onlyReviewer {
        paused = value;
        emit PauseChanged(value);
    }

    /// @notice Approval is bound to chain, contract, invoice ID, recipient and amount.
    function invoiceCommitment(bytes32 invoiceId, address vendor, uint256 amount) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), invoiceId, vendor, amount));
    }

    function approveInvoice(bytes32 invoiceId, address vendor, uint256 amount) external onlyReviewer {
        if (!approvedVendors[vendor]) revert VendorNotApproved(vendor);
        if (invoiceId == bytes32(0) || amount == 0 || amount > perPaymentLimit) revert AmountOutsideMandate(amount);
        if (paidInvoices[invoiceId]) revert InvoiceAlreadyPaid(invoiceId);
        bytes32 commitment = invoiceCommitment(invoiceId, vendor, amount);
        approvals[commitment] = true;
        emit InvoiceApproved(commitment, msg.sender);
    }

    function revokeApproval(bytes32 commitment) external onlyReviewer {
        delete approvals[commitment];
        emit InvoiceApprovalRevoked(commitment);
    }

    function payInvoice(bytes32 invoiceId, address vendor, uint256 amount) external nonReentrant {
        if (msg.sender != governedAccount) revert OnlyGovernedAccount();
        if (paused) revert PaymentsPaused();
        if (!approvedVendors[vendor]) revert VendorNotApproved(vendor);
        if (paidInvoices[invoiceId]) revert InvoiceAlreadyPaid(invoiceId);
        if (invoiceId == bytes32(0) || amount == 0 || amount > perPaymentLimit) revert AmountOutsideMandate(amount);
        uint256 day = block.timestamp / 1 days;
        uint256 remaining = dailyLimit - dailySpent[day];
        if (amount > remaining) revert DailyBudgetExceeded(remaining);
        bytes32 commitment = invoiceCommitment(invoiceId, vendor, amount);
        if (amount > autonomousLimit && !approvals[commitment]) revert HumanApprovalRequired(commitment);
        paidInvoices[invoiceId] = true;
        delete approvals[commitment];
        dailySpent[day] += amount;
        token.safeTransfer(vendor, amount);
        emit InvoicePaid(invoiceId, vendor, amount, commitment);
    }
}
