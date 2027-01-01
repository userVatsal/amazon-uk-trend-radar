import { runRefresh } from "../src/lib/refresh";

const result = await runRefresh();
console.log(result.message);
if (!result.ok) process.exitCode = 1;
