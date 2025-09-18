import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, booleanCV } from "@stacks/transactions";

const ERR_VOTING_NOT_ACTIVE = 200;
const ERR_VOTING_ALREADY_ACTIVE = 201;
const ERR_INVALID_PROPOSAL_ID = 202;
const ERR_INSUFFICIENT_TOKENS = 203;
const ERR_ALREADY_VOTED = 204;
const ERR_VOTE_CLOSED = 205;
const ERR_QUORUM_NOT_MET = 206;
const ERR_INVALID_VOTE_WEIGHT = 207;
const ERR_DELEGATION_EXISTS = 208;
const ERR_DELEGATE_NOT_FOUND = 209;
const ERR_DELEGATION_NOT_AUTHORIZED = 210;
const ERR_VOTE_POWER_EXCEEDED = 211;

interface Vote {
  voteWeight: number;
  voteChoice: boolean;
}

interface ProposalResults {
  yesVotes: number;
  noVotes: number;
  totalParticipation: number;
}

interface Delegation {
  delegate: string;
  delegatedPower: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class VotingMock {
  state: {
    votingActive: boolean;
    currentProposalId: number;
    quorumThreshold: number;
    delegationFee: number;
    endVotingHeight: number;
    votes: Map<string, Vote>;
    proposalResults: Map<string, ProposalResults>;
    voterDelegations: Map<string, Delegation>;
    voterBalances: Map<string, number>;
    delegatedVotes: Map<string, ProposalResults>;
  } = {
    votingActive: false,
    currentProposalId: 0,
    quorumThreshold: 100,
    delegationFee: 10,
    endVotingHeight: 0,
    votes: new Map(),
    proposalResults: new Map(),
    voterDelegations: new Map(),
    voterBalances: new Map(),
    delegatedVotes: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  admin: string = "SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7";

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      votingActive: false,
      currentProposalId: 0,
      quorumThreshold: 100,
      delegationFee: 10,
      endVotingHeight: 0,
      votes: new Map(),
      proposalResults: new Map(),
      voterDelegations: new Map(),
      voterBalances: new Map(),
      delegatedVotes: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
  }

  setQuorumThreshold(newThreshold: number): Result<boolean> {
    if (this.caller !== this.admin) return { ok: false, value: false };
    if (newThreshold <= 0) return { ok: false, value: false };
    this.state.quorumThreshold = newThreshold;
    return { ok: true, value: true };
  }

  startVoting(proposalId: number): Result<boolean> {
    if (proposalId <= 0) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (this.state.votingActive) return { ok: false, value: ERR_VOTING_ALREADY_ACTIVE };
    this.state.votingActive = true;
    this.state.currentProposalId = proposalId;
    this.state.endVotingHeight = this.blockHeight + 100;
    this.state.proposalResults.set(proposalId.toString(), { yesVotes: 0, noVotes: 0, totalParticipation: 0 });
    return { ok: true, value: true };
  }

  endVoting(proposalId: number): Result<ProposalResults | number> {
    if (proposalId <= 0) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (!this.state.votingActive) return { ok: false, value: ERR_VOTING_NOT_ACTIVE };
    if (this.state.currentProposalId !== proposalId) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (this.blockHeight < this.state.endVotingHeight) return { ok: false, value: ERR_VOTE_CLOSED };
    this.state.votingActive = false;
    const results = this.state.proposalResults.get(proposalId.toString());
    if (!results) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (results.totalParticipation < this.state.quorumThreshold) return { ok: false, value: ERR_QUORUM_NOT_MET };
    return { ok: true, value: results };
  }

  castVote(proposalId: number, voteChoice: boolean, tokens: number): Result<number | number> {
    const voter = this.caller;
    const voteKey = `${proposalId}-${voter}`;
    if (proposalId <= 0) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (!this.state.votingActive) return { ok: false, value: ERR_VOTING_NOT_ACTIVE };
    if (this.state.currentProposalId !== proposalId) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (this.blockHeight >= this.state.endVotingHeight) return { ok: false, value: ERR_VOTE_CLOSED };
    if (tokens < 1) return { ok: false, value: ERR_INSUFFICIENT_TOKENS };
    if (this.state.votes.has(voteKey)) return { ok: false, value: ERR_ALREADY_VOTED };
    const balance = this.state.voterBalances.get(voter) || 0;
    const weight = Math.floor(tokens / 2);
    if (weight > balance) return { ok: false, value: ERR_VOTE_POWER_EXCEEDED };
    this.state.votes.set(voteKey, { voteWeight: weight, voteChoice });
    const currentResults = this.state.proposalResults.get(proposalId.toString()) || { yesVotes: 0, noVotes: 0, totalParticipation: 0 };
    if (voteChoice) {
      this.state.proposalResults.set(proposalId.toString(), {
        yesVotes: currentResults.yesVotes + weight,
        noVotes: currentResults.noVotes,
        totalParticipation: currentResults.totalParticipation + weight,
      });
    } else {
      this.state.proposalResults.set(proposalId.toString(), {
        yesVotes: currentResults.yesVotes,
        noVotes: currentResults.noVotes + weight,
        totalParticipation: currentResults.totalParticipation + weight,
      });
    }
    return { ok: true, value: weight };
  }

  delegateVotePower(delegate: string, power: number): Result<boolean> {
    const delegator = this.caller;
    if (power <= 0) return { ok: false, value: ERR_INSUFFICIENT_TOKENS };
    if (delegator === delegate) return { ok: false, value: ERR_DELEGATION_NOT_AUTHORIZED };
    const balance = this.state.voterBalances.get(delegator) || 0;
    if (power > balance) return { ok: false, value: ERR_VOTE_POWER_EXCEEDED };
    const delKey = delegator;
    if (this.state.voterDelegations.has(delKey)) return { ok: false, value: ERR_DELEGATION_EXISTS };
    this.state.voterDelegations.set(delKey, { delegate, delegatedPower: power });
    return { ok: true, value: true };
  }

  castDelegatedVote(proposalId: number, voteChoice: boolean, delegatedPower: number): Result<number | number> {
    const delegate = this.caller;
    if (proposalId <= 0) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (!this.state.votingActive) return { ok: false, value: ERR_VOTING_NOT_ACTIVE };
    if (this.state.currentProposalId !== proposalId) return { ok: false, value: ERR_INVALID_PROPOSAL_ID };
    if (this.blockHeight >= this.state.endVotingHeight) return { ok: false, value: ERR_VOTE_CLOSED };
    const balance = this.state.voterBalances.get(delegate) || 0;
    const weight = Math.floor(delegatedPower / 2);
    if (weight > balance) return { ok: false, value: ERR_VOTE_POWER_EXCEEDED };
    const delKey = `${proposalId}-${delegate}`;
    const currentDelegated = this.state.delegatedVotes.get(delKey) || { totalYes: 0, totalNo: 0 };
    if (voteChoice) {
      this.state.delegatedVotes.set(delKey, { totalYes: currentDelegated.totalYes + weight, totalNo: currentDelegated.totalNo });
    } else {
      this.state.delegatedVotes.set(delKey, { totalYes: currentDelegated.totalYes, totalNo: currentDelegated.totalNo + weight });
    }
    return { ok: true, value: weight };
  }

  updateVoterBalance(voter: string, newBalance: number): Result<boolean> {
    if (this.caller !== this.admin) return { ok: false, value: false };
    this.state.voterBalances.set(voter, newBalance);
    return { ok: true, value: true };
  }

  getProposalResults(proposalId: number): ProposalResults | null {
    return this.state.proposalResults.get(proposalId.toString()) || null;
  }

  getVote(proposalId: number, voter: string): Vote | null {
    return this.state.votes.get(`${proposalId}-${voter}`) || null;
  }

  getDelegation(delegator: string): Delegation | null {
    return this.state.voterDelegations.get(delegator) || null;
  }
}

describe("Voting Contract", () => {
  let contract: VotingMock;

  beforeEach(() => {
    contract = new VotingMock();
    contract.reset();
    contract.updateVoterBalance("ST1TEST", 1000);
  });

  it("starts voting successfully", () => {
    const result = contract.startVoting(1);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.votingActive).toBe(true);
    expect(contract.state.currentProposalId).toBe(1);
    expect(contract.state.proposalResults.get("1")).toEqual({ yesVotes: 0, noVotes: 0, totalParticipation: 0 });
  });

  it("rejects starting voting when already active", () => {
    contract.startVoting(1);
    const result = contract.startVoting(2);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_VOTING_ALREADY_ACTIVE);
  });

  it("rejects invalid proposal ID", () => {
    const result = contract.startVoting(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROPOSAL_ID);
  });

  it("rejects vote when not active", () => {
    const result = contract.castVote(1, true, 4);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_VOTING_NOT_ACTIVE);
  });

  it("rejects insufficient tokens", () => {
    contract.startVoting(1);
    const result = contract.castVote(1, true, 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INSUFFICIENT_TOKENS);
  });

  it("rejects ending voting without quorum", () => {
    contract.startVoting(1);
    contract.castVote(1, true, 100);
    contract.blockHeight = 101;
    const result = contract.endVoting(1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_QUORUM_NOT_MET);
  });

  it("rejects delegation to self", () => {
    const result = contract.delegateVotePower("ST1TEST", 100);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DELEGATION_NOT_AUTHORIZED);
  });

  it("updates voter balance successfully by admin", () => {
    contract.caller = contract.admin;
    const result = contract.updateVoterBalance("ST1TEST", 2000);
    expect(result.ok).toBe(true);
    expect(contract.state.voterBalances.get("ST1TEST")).toBe(2000);
  });

  it("rejects non-admin balance update", () => {
    const result = contract.updateVoterBalance("ST1TEST", 2000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets quorum threshold successfully by admin", () => {
    contract.caller = contract.admin;
    const result = contract.setQuorumThreshold(200);
    expect(result.ok).toBe(true);
    expect(contract.state.quorumThreshold).toBe(200);
  });
});