# Decisions

Short records of the choices that shaped GripLog: what the situation was, what I chose, and what it costs. Records 1 to 4 were written down after the fact; those decisions were made while building the first version.

| #   | Decision                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | [The phone's SQLite is the source of truth, and changes leave through an outbox](0001-local-first-with-an-outbox.md) |
| 2   | [REST for sync, GraphQL for reading](0002-rest-for-sync-graphql-for-reading.md)                                      |
| 3   | [One package for the training rules and the contracts](0003-one-core-package.md)                                     |
| 4   | [Ids are made on the client, and derived where two devices must agree](0004-client-made-ids.md)                      |
| 5   | [The demo is one shared account that nobody can change](0005-shared-read-only-demo-account.md)                       |
| 6   | [One domain in front of everything](0006-one-domain.md)                                                              |
| 7   | [The API runs as a container on Lambda](0007-api-as-a-container-on-lambda.md)                                        |
| 8   | [Rate limits in three places](0008-rate-limits-in-three-places.md)                                                   |
| 9   | [GitHub deploys with short-lived roles, not stored keys](0009-deploy-with-short-lived-roles.md)                      |
| 10  | [The phone app is also published on a file host, without a server](0010-phone-app-on-a-file-host.md)                 |
