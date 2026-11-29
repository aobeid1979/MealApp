// Keep the deadline active until the response body has also been read.
export async function requestLogin(apiUrl: string, email: string, password: string, timeoutMs = 15000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: controller.signal
    });
    const data = await response.json();
    return { response, data };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("The server took too long to respond. Please try logging in again.");
    }
    if (error instanceof TypeError) {
      throw new Error("Unable to connect to the server. Please check your connection and try again.");
    }
    if (error instanceof SyntaxError) {
      throw new Error("The server returned an unexpected response. Please try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
