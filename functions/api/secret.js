export async function onRequestPost(context) {
    try {
        const { cipher, iv, expiry, passwordProtected } = await context.request.json();
        
        if (!cipher || !iv) {
            return new Response(JSON.stringify({ error: "Missing required values" }), { status: 400 });
        }

        const secretId = crypto.randomUUID();

        await context.env.PRIVASHARE_KV.put(secretId, JSON.stringify({ cipher, iv, passwordProtected }), {
            expirationTtl: expiry * 60 
        });

        return new Response(JSON.stringify({ id: secretId }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (err) {
        return new Response(JSON.stringify({ error: "Server worker internal error writing node data" }), { status: 500 });
    }
}

export async function onRequestGet(context) {
    try {
        const url = new URL(context.request.url);
        const id = url.searchParams.get('id');

        if (!id) {
            return new Response(JSON.stringify({ error: "Missing identity sequence parameters" }), { status: 400 });
        }

        const record = await context.env.PRIVASHARE_KV.get(id);
        if (!record) {
            return new Response(JSON.stringify({ error: "Payload expired or already cleared" }), { status: 404 });
        }

        // 🔥 Delete instantly on first read execution loop
        await context.env.PRIVASHARE_KV.delete(id);

        return new Response(record, {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (err) {
        return new Response(JSON.stringify({ error: "Error handling decryption read handshake" }), { status: 500 });
    }
}
