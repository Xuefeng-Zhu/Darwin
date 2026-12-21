import React, { useEffect, useState } from "react";
import { runTests } from "./recheck.js";
export default function Verify({ exp, save, compare }) {
  const [events, append] = useState([]),
    [result, finish] = useState(null),
    [error, fail] = useState("");
  const { project } = exp;
  const labels = {
    baseline: "Baseline",
    ...project.labels,
    evolved: "Evolved",
  };
  useEffect(() => {
    const ctrl = new AbortController();
    runTests(
      exp,
      (id, check) => append((list) => [...list, { id, check }]),
      ctrl.signal,
    )
      .then(finish)
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [exp]);
  const latest = events.at(-1);
  const match =
    result?.winner === exp.winner &&
    Object.entries(exp.rows).every(([k, row]) =>
      row.checks.every(({ id, pass, actions }) =>
        result?.results[k]?.some(
          (c) => c.id === id && c.pass === pass && c.actions === actions,
        ),
      ),
    );
  return (
    <div className="note verification">
      <b role="status">
        {error ||
          (!result
            ? "Testing in your browser…"
            : match
              ? "All 40 results reproduced"
              : "Results differ from the recorded experiment")}
      </b>
      <p>
        These checks run the recorded designs against the interactive store in
        fresh browser frames. No payments or model requests.
      </p>
      <progress value={events.length} max={40} />
      <small>
        {events.length} of 40 checks{" "}
        {latest && !result
          ? " · " +
            labels[latest.id] +
            " / " +
            project.scenarios[latest.check.id]
          : ""}
      </small>
      {ids.map((id) => {
        const checks = events.filter((e) => e.id === id).map((e) => e.check);
        const failed = checks.find((c) => !c.pass);
        const stats = result?.stats[id];
        return (
          <div className="verifyRow" key={id}>
            <b>{labels[id]}</b>
            <span
              className={failed ? "red" : checks.length === 8 ? "green" : ""}
            >
              {checks.length
                ? checks.filter((c) => c.pass).length +
                  "/" +
                  checks.length +
                  " passed"
                : "—"}
            </span>
            <strong>{stats ? stats.actions + " actions" : ""}</strong>
            {failed && <small className="red">{project.scenarios[failed.id]} · {failed.issue}</small>}
          </div>
        );
      })}
      {result && (
        <>
          <p>
            {result.winner
              ? "Winner · " +
                labels[result.winner] +
                " · " +
                result.stats.baseline.actions +
                " → " +
                result.stats[result.winner].actions +
                " actions"
              : "No eligible design."}
          </p>
          <div className="buttons">
            {match && (
              <button className="action" onClick={compare}>
                Compare designs
              </button>
            )}
            <button
              className="smallbtn"
              onClick={() =>
                save(
                  "darwin-browser-checks.json",
                  JSON.stringify(result, null, 2),
                )
              }
            >
              Download checks
            </button>
          </div>
        </>
      )}
    </div>
  );
}
const ids = ["baseline", "A", "B", "C", "evolved"];
