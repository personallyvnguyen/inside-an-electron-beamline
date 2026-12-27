// The page /from-pictures-to-twin/: each step in a file of its own.
import { $, motion, move } from "./draw.js";
import { five } from "./five.js";
import { taking } from "./taking.js";
import { cleaning } from "./cleaning.js";
import { late } from "./late.js";
import { building } from "./building.js";
import { adjusting } from "./adjusting.js";
import { gaps } from "./gaps.js";
import { use } from "./use.js";

Runs.root = "../"; use();
const data = await (await fetch("data.json")).json();
data.shots.forEach((s) => { s.x = s.x.map((v) => v / 100); s.y = s.y.map((v) => v / 100); });
five(data); taking(data); cleaning(data); late(); building(data); adjusting(data); gaps();

const still = $("still"), says = () => { still.textContent = motion.on ? "Stop the moving pictures" : "Let the pictures move"; };
still.addEventListener("click", () => { move(!motion.on); says(); }); says();
