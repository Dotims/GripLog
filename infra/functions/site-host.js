// CloudFront Function, viewer request, in front of the web dashboard.
// The dashboard sits behind API Gateway, whose own domain is the Host it sees. This passes on the
// host the visitor asked for, replacing whatever the caller sent under the same name, so the
// dashboard can tell that a form was posted from its own pages.
function handler(event) {
  const request = event.request;
  request.headers["x-forwarded-host"] = { value: request.headers.host.value };
  return request;
}
