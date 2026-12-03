const ID = "[A-Za-z0-9_-]{1,64}";

const ROUTES: [string, RegExp][] = [
  ["GET", /^\/health$/],
  ["GET", /^\/setup$/],
  ["PUT", /^\/setup$/],
  ["POST", /^\/setup\/(test-key|test-email)$/],
  ["POST", /^\/auth\/(register|login|logout|forgot|reset|reset\/check)$/],
  ["GET", /^\/auth\/me$/],
  ["PATCH", /^\/account\/username$/],
  ["POST", /^\/account\/password$/],
  ["GET", /^\/account\/stats$/],
  ["GET", /^\/leaderboard$/],
  ["GET", /^\/warden$/],
  ["PUT", /^\/warden$/],
  ["DELETE", /^\/warden$/],
  ["POST", /^\/warden\/models$/],
  ["GET", /^\/games$/],
  ["POST", /^\/games$/],
  ["GET", /^\/games\/current$/],
  ["GET", new RegExp(`^/games/${ID}$`)],
  ["GET", new RegExp(`^/games/${ID}/(investigation|report)$`)],
  ["POST", new RegExp(`^/games/${ID}/(ask|guess|hint|inspect|deduce)$`)],
];

export const allowedApi = (method: string, path: string): boolean => {
  const clean = path.split("?")[0] ?? "";
  return ROUTES.some(([verb, pattern]) => verb === method.toUpperCase() && pattern.test(clean));
};
