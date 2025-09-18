(define-constant ERR-VOTING-NOT-ACTIVE u200)
(define-constant ERR-VOTING-ALREADY-ACTIVE u201)
(define-constant ERR-INVALID-PROPOSAL-ID u202)
(define-constant ERR-INSUFFICIENT-TOKENS u203)
(define-constant ERR-ALREADY-VOTED u204)
(define-constant ERR-VOTE-CLOSED u205)
(define-constant ERR-QUORUM-NOT-MET u206)
(define-constant ERR-INVALID-VOTE-WEIGHT u207)
(define-constant ERR-DELEGATION-EXISTS u208)
(define-constant ERR-DELEGATE-NOT-FOUND u209)
(define-constant ERR-DELEGATION-NOT-AUTHORIZED u210)
(define-constant ERR-VOTE-POWER-EXCEEDED u211)

(define-data-var voting-active bool false)
(define-data-var current-proposal-id uint u0)
(define-data-var quorum-threshold uint u100)
(define-data-var delegation-fee uint u10)
(define-data-var end-voting-height uint u0)

(define-map votes 
  { proposal-id: uint, voter: principal } 
  { vote-weight: uint, vote-choice: bool }
)

(define-map proposal-results 
  { proposal-id: uint } 
  { yes-votes: uint, no-votes: uint, total-participation: uint }
)

(define-map voter-delegations 
  { delegator: principal } 
  { delegate: principal, delegated-power: uint }
)

(define-map voter-balances 
  { voter: principal } 
  uint
)

(define-map delegated-votes 
  { proposal-id: uint, delegate: principal } 
  { total-yes: uint, total-no: uint }
)

(define-read-only (get-vote (proposal-id uint) (voter principal))
  (map-get? votes { proposal-id: proposal-id, voter: voter })
)

(define-read-only (get-proposal-results (proposal-id uint))
  (map-get? proposal-results { proposal-id: proposal-id })
)

(define-read-only (get-delegation (delegator principal))
  (map-get? voter-delegations { delegator: delegator })
)

(define-read-only (get-voter-balance (voter principal))
  (map-get? voter-balances { voter: voter })
)

(define-read-only (get-delegated-votes (proposal-id uint) (delegate principal))
  (map-get? delegated-votes { proposal-id: proposal-id, delegate: delegate })
)

(define-read-only (calculate-quadratic-weight (tokens uint))
  (let ((sqrt-tokens (/ tokens u2)))
    (if (> tokens u0)
      sqrt-tokens
      u0
    )
  )
)

(define-private (validate-proposal-id (id uint))
  (if (> id u0)
    (ok true)
    (err ERR-INVALID-PROPOSAL-ID)
  )
)

(define-private (validate-tokens (tokens uint))
  (if (>= tokens u1)
    (ok true)
    (err ERR-INSUFFICIENT-TOKENS)
  )
)

(define-private (check-quorum (proposal-id uint) (total-weight uint))
  (let ((results (unwrap! (map-get? proposal-results { proposal-id: proposal-id }) (err ERR-INVALID-PROPOSAL-ID))))
    (if (>= total-weight (var-get quorum-threshold))
      (ok true)
      (err ERR-QUORUM-NOT-MET)
    )
  )
)

(define-private (has-voted (proposal-id uint) (voter principal))
  (is-some (map-get? votes { proposal-id: proposal-id, voter: voter }))
)

(define-private (voting-ended)
  (if (<= block-height (var-get end-voting-height))
    false
    true
  )
)

(define-public (set-quorum-threshold (new-threshold uint))
  (begin
    (asserts! (is-eq tx-sender 'SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-threshold u0) (err u212))
    (var-set quorum-threshold new-threshold)
    (ok true)
  )
)

(define-public (set-delegation-fee (new-fee uint))
  (begin
    (asserts! (is-eq tx-sender 'SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7) (err ERR-NOT-AUTHORIZED))
    (asserts! (<= new-fee u100) (err u213))
    (var-set delegation-fee new-fee)
    (ok true)
  )
)

(define-public (start-voting (proposal-id uint))
  (begin
    (try! (validate-proposal-id proposal-id))
    (asserts! (not (var-get voting-active)) (err ERR-VOTING-ALREADY-ACTIVE))
    (var-set voting-active true)
    (var-set current-proposal-id proposal-id)
    (var-set end-voting-height (+ block-height u100))
    (map-set proposal-results { proposal-id: proposal-id } 
      { yes-votes: u0, no-votes: u0, total-participation: u0 }
    )
    (ok true)
  )
)

(define-public (end-voting (proposal-id uint))
  (begin
    (try! (validate-proposal-id proposal-id))
    (asserts! (var-get voting-active) (err ERR-VOTING-NOT-ACTIVE))
    (asserts! (is-eq (var-get current-proposal-id) proposal-id) (err ERR-INVALID-PROPOSAL-ID))
    (asserts! (voting-ended) (err ERR-VOTE-CLOSED))
    (var-set voting-active false)
    (let ((results (unwrap! (map-get? proposal-results { proposal-id: proposal-id }) (err ERR-INVALID-PROPOSAL-ID))))
      (try! (check-quorum proposal-id (get total-participation results)))
    )
    (ok (get-proposal-results proposal-id))
  )
)

(define-public (cast-vote (proposal-id uint) (vote-choice bool) (tokens uint))
  (let (
    (voter tx-sender)
    (vote-weight (calculate-quadratic-weight tokens))
  )
    (try! (validate-proposal-id proposal-id))
    (asserts! (var-get voting-active) (err ERR-VOTING-NOT-ACTIVE))
    (asserts! (is-eq (var-get current-proposal-id) proposal-id) (err ERR-INVALID-PROPOSAL-ID))
    (asserts! (not (voting-ended)) (err ERR-VOTE-CLOSED))
    (try! (validate-tokens tokens))
    (asserts! (not (has-voted proposal-id voter)) (err ERR-ALREADY-VOTED))
    (asserts! (<= vote-weight (get-voter-balance voter)) (err ERR-VOTE-POWER-EXCEEDED))
    (map-set votes { proposal-id: proposal-id, voter: voter } 
      { vote-weight: vote-weight, vote-choice: vote-choice }
    )
    (let ((current-results (unwrap! (map-get? proposal-results { proposal-id: proposal-id }) (err ERR-INVALID-PROPOSAL-ID))))
      (if vote-choice
        (map-set proposal-results { proposal-id: proposal-id }
          { 
            yes-votes: (+ (get yes-votes current-results) vote-weight),
            no-votes: (get no-votes current-results),
            total-participation: (+ (get total-participation current-results) vote-weight)
          }
        )
        (map-set proposal-results { proposal-id: proposal-id }
          { 
            yes-votes: (get yes-votes current-results),
            no-votes: (+ (get no-votes current-results) vote-weight),
            total-participation: (+ (get total-participation current-results) vote-weight)
          }
        )
      )
    )
    (ok vote-weight)
  )
)

(define-public (delegate-vote-power (delegate principal) (power uint))
  (let ((delegator tx-sender))
    (asserts! (> power u0) (err ERR-INSUFFICIENT-TOKENS))
    (asserts! (not (is-eq delegator delegate)) (err ERR-DELEGATION-NOT-AUTHORIZED))
    (asserts! (<= power (get-voter-balance delegator)) (err ERR-VOTE-POWER-EXCEEDED))
    (asserts! (is-none (map-get? voter-delegations { delegator: delegator })) (err ERR-DELEGATION-EXISTS))
    (map-set voter-delegations { delegator: delegator }
      { delegate: delegate, delegated-power: power }
    )
    (ok true)
  )
)

(define-public (cast-delegated-vote (proposal-id uint) (vote-choice bool) (delegated-power uint))
  (let (
    (delegate tx-sender)
    (weight (calculate-quadratic-weight delegated-power))
  )
    (try! (validate-proposal-id proposal-id))
    (asserts! (var-get voting-active) (err ERR-VOTING-NOT-ACTIVE))
    (asserts! (is-eq (var-get current-proposal-id) proposal-id) (err ERR-INVALID-PROPOSAL-ID))
    (asserts! (not (voting-ended)) (err ERR-VOTE-CLOSED))
    (asserts! (<= weight (get-voter-balance delegate)) (err ERR-VOTE-POWER-EXCEEDED))
    (let ((current-delegated (unwrap! (map-get? delegated-votes { proposal-id: proposal-id, delegate: delegate }) (err u214))))
      (if vote-choice
        (map-set delegated-votes { proposal-id: proposal-id, delegate: delegate }
          { total-yes: (+ (get total-yes current-delegated) weight), total-no: (get total-no current-delegated) }
        )
        (map-set delegated-votes { proposal-id: proposal-id, delegate: delegate }
          { total-yes: (get total-yes current-delegated), total-no: (+ (get total-no current-delegated) weight) }
        )
      )
    )
    (ok weight)
  )
)

(define-public (update-voter-balance (voter principal) (new-balance uint))
  (begin
    (asserts! (is-eq tx-sender 'SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7) (err ERR-NOT-AUTHORIZED))
    (map-set voter-balances { voter: voter } new-balance)
    (ok true)
  )
)