export async function onRequest(context) {
  const { request } = context
  const url = new URL(request.url)
  const targetUrl = new URL('https://itunes.apple.com/lookup')
  url.searchParams.forEach((value, key) => targetUrl.searchParams.set(key, value))

  try {
    const response = await fetch(targetUrl.toString(), {
      headers: { Accept: 'application/json' },
    })
    const text = await response.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      return new Response(
        JSON.stringify({
          error: 'json_parse_failed',
          status: response.status,
          statusText: response.statusText,
          body: text.slice(0, 300),
        }),
        {
          status: 502,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json',
          },
        }
      )
    }

    return new Response(JSON.stringify(data), {
      status: response.status,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=300',
      },
    })
  } catch (err) {
    console.error('upstream fetch failed', err)
    return new Response(
      JSON.stringify({
        error: 'fetch_failed',
        name: err?.name,
        message: err?.message,
        cause: err?.cause ? String(err.cause) : undefined,
      }),
      {
      status: 502,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json',
      },
      }
    )
  }
}
