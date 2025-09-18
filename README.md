# 🌱 Community Funding DAO

Welcome to the decentralized powerhouse for local economic growth! This Web3 project empowers communities to pool investments, vote democratically on funding local businesses, and drive real impact using the Stacks blockchain with Clarity smart contracts. Say goodbye to gatekept venture capital—hello, community-driven prosperity!

## ✨ Features

💰 **Pooled Investments**: Community members stake STX or SIP-010 tokens into shared pools for collective funding
🗳️ **Democratic Voting**: Propose and vote on local business funding requests with quadratic voting to amplify small voices
📊 **Transparent Tracking**: Real-time dashboards for pool balances, vote tallies, and fund disbursements
🔒 **Secure Disbursement**: Automated release of funds only after approval, with clawback options for fraud
🎁 **Incentives & Rewards**: Earn governance tokens for participation, staking, and successful investments
📈 **Impact Reporting**: Businesses report milestones; voters track ROI and community benefits

## 🛠 Smart Contracts (8 Total)

This project leverages 8 interconnected Clarity smart contracts for robust, secure operations:

1. **Governance Token Contract**: Mints and manages DAO tokens for voting power.
2. **Membership Contract**: Handles user onboarding, KYC-lite verification, and role assignments.
3. **Investment Pool Contract**: Manages staking/unstaking of funds into community pools.
4. **Proposal Contract**: Allows creation, editing, and expiration of funding proposals.
5. **Voting Contract**: Executes quadratic voting logic and tallies results.
6. **Disbursement Contract**: Automates fund releases to approved businesses with multi-sig safeguards.
7. **Reward Contract**: Distributes incentives based on participation and outcomes.
8. **Oracle Integration Contract**: Fetches off-chain business verification data (e.g., via Stacks oracles).

## 🚀 How It Works

**For Community Investors (Voters)**

- Stake STX or tokens into a pool via the Investment Pool Contract
- Earn governance tokens through the Membership and Reward Contracts
- Browse proposals (e.g., "Fund a neighborhood cafe with $5K") in the Proposal Contract
- Cast votes using quadratic mechanics in the Voting Contract—your voice scales with commitment!
- Once approved, watch funds flow via the Disbursement Contract and track returns

**For Local Businesses**

- Verify eligibility through the Membership Contract (simple docs upload)
- Submit a funding proposal with details like use-of-funds and impact metrics
- Rally community support during the voting window
- Receive funds post-approval and submit progress reports for ongoing rewards

**For DAO Admins**

- Monitor pools and proposals via read-only functions
- Trigger reward distributions or clawbacks if needed
- Upgrade contracts (if using Clarity's traits for extensibility)

## 🌍 Real-World Impact

Tackles funding deserts in local economies: Small businesses in rural or urban underserved areas often lack access to loans. This DAO democratizes investment, fosters community buy-in, and builds verifiable impact—e.g., job creation, sustainability goals. Built on Stacks for low fees and Bitcoin finality.

## 📋 Getting Started

1. Clone the repo and set up your Stacks dev environment
2. Deploy contracts using Clarinet
3. Interact via the Stacks wallet or a custom dApp frontend (e.g., React + Stacks.js)

Let's build thriving communities—one vote at a time! 🚀