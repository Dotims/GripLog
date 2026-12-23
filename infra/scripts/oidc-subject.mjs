// Prints who this GitHub Actions job is to AWS: the subject of the token GitHub signs for it.
// The trust policy of the role must equal this string exactly. Nothing in it is secret.
const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: token } = process.env;
if (!url || !token) {
  throw new Error("No token to ask for: the job needs `permissions: id-token: write`.");
}

const response = await fetch(`${url}&audience=sts.amazonaws.com`, {
  headers: { Authorization: `bearer ${token}` },
});
if (!response.ok) throw new Error(`GitHub answered ${response.status} to the token request`);
const { value } = await response.json();
const claims = JSON.parse(Buffer.from(value.split(".")[1], "base64url").toString("utf8"));

console.log(`This job is: ${claims.sub}`);
