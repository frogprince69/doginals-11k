export default async function handler(req, res) {
  const raw = Array.isArray(req.query?.num) ? req.query.num[0] : req.query?.num;
  const num = Number.parseInt(String(raw ?? ''), 10);

  if (!Number.isInteger(num) || num < 0 || num > 10999) {
    return res.status(400).json({ error: 'Inscription number must be 0..10999' });
  }

  try {
    const upstream = await fetch(`https://api.doggy.market/inscriptions/${num}`, {
      headers: { 'User-Agent': 'Doginals11kChronicle/1.0' },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Upstream HTTP ${upstream.status}` });
    }

    const d = await upstream.json();
    let textPreview = null;

    if (d.contentType && d.contentType.startsWith('text/') && (d.contentLength || 0) <= 512) {
      try {
        const tres = await fetch(`https://cdn.doggy.market/content/${d.inscriptionId}`, {
          signal: AbortSignal.timeout(5000),
        });
        if (tres.ok) textPreview = (await tres.text()).slice(0, 240);
      } catch {
        // ignore optional text preview timeout
      }
    }

    const record = {
      n: d.inscriptionNumber,
      id: d.inscriptionId,
      blk: d.blockHeight,
      ts: d.inscribedAt,
      ct: d.contentType || 'unknown',
      len: d.contentLength || 0,
      colId: d.nft?.collectionId || null,
      colName: d.nft?.collection?.name || null,
      itemName: d.nft?.itemName || null,
      itemId: d.nft?.itemId || null,
      minter: d.inscribedBy || null,
      owner: d.owner || null,
      held: Boolean(d.inscribedBy && d.owner && d.inscribedBy === d.owner),
      listedPriceDoge: d.listed?.price ? Math.round(d.listed.price / 1e8) : null,
      text: textPreview,
      _source: 'vercel-live',
    };

    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json(record);
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Upstream fetch failed' });
  }
}
