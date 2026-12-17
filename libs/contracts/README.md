# @mixbox/contracts

Request and response shapes shared by `apps/api` and `apps/web`. Declare a wire
shape here once and import it from both apps, so a change on the server is a
compile error in the web app instead of a runtime surprise.

Types and plain constants only: no framework code (no NestJS decorators, no
React), so both apps can depend on it.
