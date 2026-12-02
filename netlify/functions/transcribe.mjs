const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export default async (request) => {
  if (request.method !== "POST") {
    return json({ error: "Méthode non autorisée." }, 405);
  }

  const requiredCode =
    globalThis.Netlify?.env?.get("MEDIAGENDA_ACCESS_CODE") ||
    process.env.MEDIAGENDA_ACCESS_CODE;
  const suppliedCode = request.headers.get("x-mediagenda-access-code");

  if (!requiredCode) {
    return json({ error: "Le code d’accès n’est pas configuré sur Netlify." }, 503);
  }
  if (!suppliedCode || suppliedCode !== requiredCode) {
    return json({ error: "Code d’accès invalide." }, 401);
  }

  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== requestUrl.origin) {
    return json({ error: "Origine non autorisée." }, 403);
  }

  const apiKey =
    globalThis.Netlify?.env?.get("OPENAI_API_KEY") ||
    process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return json({ error: "La clé API OpenAI n'est pas paramétrée sur Netlify." }, 503);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4_300_000) {
    return json({ error: "Enregistrement trop volumineux. Raccourcissez-le." }, 413);
  }

  try {
    const incoming = await request.formData();
    const audio = incoming.get("audio");

    if (!(audio instanceof Blob) || audio.size === 0) {
      return json({ error: "Aucun fichier audio reçu" }, 400);
    }

    if (audio.size > 4_000_000) {
      return json({ error: "Enregistrement trop volumineux. Raccourcissez-le." }, 413);
    }

    const contentType = audio.type || "audio/webm";
    if (!contentType.startsWith("audio/")) {
      return json({ error: "Format audio non reconnu." }, 415);
    }

    const openAiForm = new FormData();
    openAiForm.append("file", audio, "mediagenda-recording.webm");
    openAiForm.append("model", "gpt-transcribe");
    openAiForm.append("response_format", "json");

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: openAiForm,
      signal: AbortSignal.timeout(50000),
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error("OpenAI transcription error:", response.status);
      return json(
        { error: "La transcription a échoué. Vérifiez la connexion et réessayez." },
        response.status === 429 ? 429 : 502
      );
    }

    return json({ text: typeof result.text === "string" ? result.text : "" });
  } catch (error) {
    console.error("Transcription function error:", error);
    return json(
      { error: "Impossible de joindre le service de transcription. Réessayez ou utilisez la saisie manuelle." },
      502
    );
  }
};
