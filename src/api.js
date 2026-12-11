export async function request(path, options = {}) {
    const response = await fetch(path, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json" } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const responseText = await response.text();
    let payload;

    try {
        payload = responseText ? JSON.parse(responseText) : undefined;
    } catch {
        if (!response.ok) {
            throw new Error(
                `Backend request failed with status ${response.status}. Check the PHP API and Python analytics services.`
            );
        }
        throw new Error("The backend returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(
            (payload && payload.error)
                || `Backend request failed with status ${response.status}. Check that the services are running.`
        );
    }

    if (payload === undefined) {
        throw new Error("The backend returned an empty response.");
    }

    return payload;
}
