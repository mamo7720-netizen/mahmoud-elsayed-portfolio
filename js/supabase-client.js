window.PORTFOLIO_SUPABASE = {
  url: "https://dxcbprwqnbzfocsbbqnu.supabase.co",
  publishableKey: "sb_publishable_fMamu2xVhH45bU8-gm0Y-w_FUjp8gnc"
};

window.getPortfolioSupabase = (function () {
  let cached = null;
  return function () {
    if (cached) return cached;
    if (!window.supabase || !window.PORTFOLIO_SUPABASE) return null;
    cached = window.supabase.createClient(
      window.PORTFOLIO_SUPABASE.url,
      window.PORTFOLIO_SUPABASE.publishableKey,
      {
        auth: {
          // Passkeys are experimental in Supabase Auth and require explicit opt-in.
          experimental: { passkey: true }
        }
      }
    );
    return cached;
  };
})();
