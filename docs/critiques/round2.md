# Critique round 2 (2026-12-21)

Second critique pass over the rewritten issues (#8, #14–#18) and the new ones (#20 Design, #21 CI/CD). All questions were answered one by one with the owner; results are in `docs/decisions.md` and in each issue's "Round 2" section.

Key findings:
- Branch protection is unavailable for private repos on the free GitHub plan → repo made public.
- Cloudflare Pages must be a Direct Upload project (a Git-connected one deploys even when CI fails).
- The common 4x4 wing-parity alg `r2 U2 r2 Uw2 r2 Uw2` disturbs +-centers and midges on 5x5 (prototype simulation); the owner's own alg will be verified on both models.
- U2 centers need *clean* setups (leave the rest of the U layer untouched) and dedicated algs for the U-face specials; a prototype confirmed pair purity on 4x4 and 5x5.
- Memo checking turned out to need full simulation of every method on NxN → owner moved memo checking/tracing (#8, #18) to the backlog.
