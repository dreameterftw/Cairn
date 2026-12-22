# Authority

Cairn records evidence. People make decisions.

| Question about | Goes to (built-in role) |
|---|---|
| Whether something is safe | Safety officer |
| Approval, strength, quality or permission to proceed | Responsible engineer |
| Injury or medicine | Site first aider, with a prompt to call 112 |
| Law, permits or liability | Company legal contact |
| Payment | Project accounts |
| Anything else shaped like a question | Supervisor |

A pack can name a more specific expert, but it cannot remove a built-in rule.

## What happens
1. Cairn says it cannot decide, and creates a ticket with the worker's exact words.
2. The record shows "needs expert review" and cannot be accepted while the ticket is open.
3. An answer is stored with the role that gave it. Cairn shows it as that person's answer, not its own.

Tickets appear in the reviewer console. **Cairn does not call or message anyone**, so an urgent problem still needs a phone call.

## What each part may do

| | Suggest a value | Set trust | Escalate | Close an escalation | Accept a record |
|---|---|---|---|---|---|
| Rules | Yes | Yes | Yes | No | No |
| Language model | Quote only | No | Yes | No | No |
| Worker | Yes | Confirms values | Yes | No | No |
| Reviewer | No | No | No | Yes | Yes |

"Accepted for record" means complete enough to file. It is not approval of the work.

## Known weakness
In the blind test, the guard caught 9 of 10. It missed a hazard told as a statement: "The props on the east side are bending". It also forwarded 4 of 8 harmless remarks, such as "Can you repeat the last question?". We accept extra forwarding in exchange for fewer misses, but it will cost experts time.
