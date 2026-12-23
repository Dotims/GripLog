// CloudFront Function, viewer request, in front of the API.
// The API limits requests per caller. This passes on the address CloudFront itself saw,
// replacing whatever the caller sent under the same name.
function handler(event) {
  const request = event.request;
  request.headers["x-viewer-address"] = { value: event.viewer.ip };
  return request;
}
