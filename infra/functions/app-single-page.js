// CloudFront Function, viewer request, in front of the phone app's browser build.
// The app is a single page: a deep link such as /app/workouts/123 has no file behind it,
// so a path without a file extension gets the page and the app's router takes it from there.
function handler(event) {
  const request = event.request;
  if (request.uri === "/app") {
    return {
      statusCode: 308,
      statusDescription: "Permanent Redirect",
      headers: { location: { value: "/app/" } },
    };
  }
  const lastSegment = request.uri.substring(request.uri.lastIndexOf("/") + 1);
  if (!lastSegment.includes(".")) request.uri = "/app/index.html";
  return request;
}
