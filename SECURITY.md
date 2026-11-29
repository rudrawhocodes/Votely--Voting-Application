# Security Policy & Architecture

Votely treats security as a core pillar:
- **Authentication**: JWT stored in secure, `httpOnly` cookies (`SameSite=lax`).
- **Data Protection**: Centralized error handling sanitizes all database errors (e.g., MongoDB E11000 duplicate keys map to clean user errors without leaking internal schema or collection names).
- **Integrity**: Compound unique indexes (`poll` + `user`) prevent double voting at the database level.
- **Authorization**: Server-side checks enforce creator permissions, voting window constraints, and results privacy (`hideResultsBeforeVote`).
- **Rate Limiting**: Express rate limiters protect authentication and API endpoints against brute force and abuse.
