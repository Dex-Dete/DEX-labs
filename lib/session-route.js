// Express 4 does not forward rejected promises to error middleware.
module.exports = function sessionRoute(handler) {
  return (req, res, next) => handler(req, res).catch(error => {
    if (res.headersSent) return next(error);
    console.error('[session]', error.message);
    res.status(503).json({ error: 'Session data unavailable. Check the server logs and retry.' });
  });
};
