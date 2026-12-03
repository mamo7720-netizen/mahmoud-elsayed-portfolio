window.PORTFOLIO_SUPABASE = {
  url: "https://dxcbprwqnbzfocsbbqnu.supabase.co",
  publishableKey: "sb_publishable_fMamu2xVhH45bU8-gm0Y-w_FUjp8gnc"
};

window.getPortfolioSupabase = function () {
  if (!window.supabase || !window.PORTFOLIO_SUPABASE) return null;
  return window.supabase.createClient(window.PORTFOLIO_SUPABASE.url, window.PORTFOLIO_SUPABASE.publishableKey);
};
