# @mixbox/pricing

Price rules shared by `apps/api` and `apps/web`: the box discount tiers, the
price floor and "add X more for the next discount". Pure functions on agorot
(integers), no framework code. The API decides every price; the web uses the
same functions only to explain it ("עוד 49.12 ₪ ל־15%").
