import runs from "./runs.json";
import Verify from "./Verify.jsx";
import "./hosted.css";
import Replay from "./Replay.jsx";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Globe,
  History,
  Play,
  SquareArrowOutUpRight,
  SlidersHorizontal,
  Check,
  X,
  LoaderCircle,
  Download,
  ArrowRight,
  ChevronRight,
  FlaskConical,
  GitCompareArrows,
  Clock3,
} from "lucide-react";
import "@fontsource-variable/geist";
import "./style.css";
import "./evolution.css";
import { Evolution, Failure } from "./Evolution.jsx";

const ids = ["baseline", "A", "B", "C", "evolved"];
const Context = React.createContext(null);
function useProject() {
  const project = React.useContext(Context);
  const labels = {
    baseline: "Baseline",
    ...project.labels,
    evolved: "Evolved",
  };
  const desc = (id) => (id.length === 1 ? id + " · " + labels[id] : labels[id]);
  const web = !!project.sourceUrl;
  const source = (design, guest = false) =>
    web
      ? "/snapshot/" +
        Object.keys(runs.python.rows).find(
          (k) => runs.python.rows[k].design === design,
        ) +
        ".html"
      : project.id === "hydrogen"
        ? project.page +
          "?user=" +
          (guest ? "guest" : "returning") +
          "&design=" +
          encodeURIComponent(JSON.stringify(design))
        : monoSource(design, guest);
  const download = (exp, id) =>
    web
      ? save("darwin-navigation.html", exp.rows[id].snippet)
      : patch(exp.rows.baseline.design, exp.rows[id].design, project.file);
  return {
    ...project,
    labels,
    desc,
    web,
    source,
    download,
    total: Object.keys(project.scenarios).length,
  };
}
const tasks = ["Baseline", "Generate", "Test", "Evolve", "Verify"];
const money = (n) => "$" + (n / 100).toFixed(2);
const seconds = (ms) => (ms / 1000).toFixed(1) + "s";
const when = (t) =>
  new Date(t).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
const monoSource = (design, guest = false) =>
  "/mono/index.html?user=" +
  (guest ? "guest" : "returning") +
  "&design=" +
  encodeURIComponent(JSON.stringify(design));

function save(name, text) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}
const lines = (object, mark) =>
  JSON.stringify(object, null, 2)
    .split("\n")
    .map((l) => mark + l)
    .join("\n");
function patch(base, spec, file = "public/mono/checkout.json") {
  const text = [
    "diff --git a/" + file + " b/" + file,
    "--- a/" + file,
    "+++ b/" + file,
    "@@ -1," +
      (Object.keys(base).length + 2) +
      " +1," +
      (Object.keys(spec).length + 2) +
      " @@",
    lines(base, "-"),
    lines(spec, "+"),
    "",
  ].join("\n");
  save(
    file.includes("hydrogen") ? "hydrogen-flow.patch" : "mono-checkout.patch",
    text,
  );
}
function Modal({ title, close, children, wide = false }) {
  const dialog = useRef();
  useEffect(() => {
    const d = dialog.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="box">
        <div className="modalTop">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Preview({ id, spec }) {
  const { desc, source, web, id: projectId } = useProject();
  const ref = useRef();
  const [scale, setScale] = useState(0.65);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      setScale(
        e.contentRect.width /
          (web ? 1280 : projectId === "hydrogen" ? 880 : 584),
      ),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [web, projectId]);
  return (
    <div className="preview" ref={ref}>
      <iframe
        sandbox={web ? "" : undefined}
        title={desc(id) + " preview"}
        style={{ transform: "scale(" + scale + ")" }}
        src={source(spec, id === "B")}
      />
    </div>
  );
}
function Candidate({ id, spec, row, open, exp }) {
  const { labels, desc, total, scenarios } = useProject();
  const check = row?.checks?.at(-1),
    running = !!row?.testing;
  return (
    <article>
      <button
        className="cardtop"
        onClick={open}
        aria-label={"Open " + desc(id)}
      >
        <b className="letter">{id}</b>
        {labels[id]}
        <SquareArrowOutUpRight size={18} />
      </button>
      {running && check ? (
        <div className="preview playframe">
          <img
            src={"/evidence/" + exp.id + "/" + id + "-" + check.id + ".jpg"}
            alt="Last completed test"
          />
          <span>
            {scenarios[check.id]} · {check.pass ? "Passed" : "Failed"}
          </span>
        </div>
      ) : (
        <Preview id={id} spec={spec} />
      )}
      <button className="metric" onClick={open}>
        {running ? (
          <>
            <LoaderCircle size={15} className="spin" /> Testing ·{" "}
            {scenarios[row.testing]} ({row.checks.length}/{total})
          </>
        ) : (
          <>
            <span>
              Actions <b>{row?.stats?.actions ?? "—"}</b>
            </span>
            <span>
              Checks <b>{row?.stats ? row.stats.passed + "/" + total : "—"}</b>
            </span>
            <span className={row?.stats?.eligible ? "green" : "muted"}>
              {row?.stats?.eligible ? (
                <>
                  <Check size={14} /> Pass
                </>
              ) : row?.stats ? (
                "Fail"
              ) : (
                "Ready"
              )}
            </span>
          </>
        )}
      </button>
    </article>
  );
}
function Profile({ id, spec, row, exp, base }) {
  const { desc, source, web, download } = useProject();
  const [guest, setGuest] = useState(id === "B");
  return (
    <>
      {web ? (
        <div className="sub">
          Read-only snapshot · Links open verification receipts
        </div>
      ) : (
        <div className="sub">
          <button onClick={() => setGuest(!guest)}>
            Try as {guest ? "returning customer" : "guest"}
          </button>
          <span>Use fictional details · No payment</span>
        </div>
      )}
      <iframe
        sandbox={web ? "" : undefined}
        className="fullview"
        title={"Interactive " + desc(id)}
        src={source(spec, guest)}
      />
      <div className="note">
        <b>{row?.model || "Local design"}</b>
        {row?.model &&
          " · " +
            seconds(row.ms) +
            " · " +
            row.tokens.toLocaleString() +
            " tokens"}
        <p>
          {row?.reason ||
            "Reference preview. Run an experiment to measure this design."}
        </p>
        <div className="genes">
          {Object.entries(spec).map(([key, value]) => (
            <span key={key} className={value !== base[key] ? "changed" : ""}>
              {key} <b>{String(value)}</b>
            </span>
          ))}
        </div>
        {row?.stats?.eligible && id !== "baseline" && (
          <button className="action" onClick={() => download(exp, id)}>
            <Download size={16} /> {web ? "Export HTML" : "Export patch"}
          </button>
        )}
      </div>
    </>
  );
}
function Results({ data, exp, show }) {
  const { desc, paths, web } = useProject();
  return (
    <section className="results">
      <div className="secthead">
        <h2>Test results</h2>
        <small>Select any result to see the browser evidence</small>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Scenario</th>
              {ids.map((id) => (
                <th key={id}>
                  <button
                    onClick={() => show({ type: "profile", id })}
                    disabled={!exp?.rows[id]}
                  >
                    {desc(id)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.scenarios).map(([key, name]) => (
              <tr key={key}>
                <td>{name}</td>
                {ids.map((id) => {
                  const row = exp?.rows[id],
                    check = row?.checks?.find((c) => c.id === key);
                  return (
                    <td key={id} className={exp?.winner === id ? "win" : ""}>
                      {check ? (
                        <button
                          aria-label={desc(id) + " " + name + " evidence"}
                          className={check.pass ? "green" : "red"}
                          onClick={() => show({ type: "proof", id, check })}
                        >
                          {check.pass ? <Check size={16} /> : <X size={16} />}
                          {paths.includes(key) && check.actions}
                        </button>
                      ) : row?.testing === key ? (
                        <LoaderCircle className="spin" size={15} />
                      ) : (
                        "—"
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="sum">
              <td>{web ? "Navigation actions" : "Purchase actions"}</td>
              {ids.map((id) => (
                <td className={exp?.winner === id ? "win" : ""} key={id}>
                  {exp?.rows[id]?.stats?.actions ?? "—"}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <small className="explain">
        {web ? (
          "One action per click or scroll of up to 640 px. All checks must pass."
        ) : (
          <>
            Each click or field fill counts once. The total covers the first
            three scenarios. All eight checks must pass.
          </>
        )}
      </small>
    </section>
  );
}
function Summary({ exp, open, replay }) {
  const { labels, paths, web } = useProject();
  const { rows, winner } = exp;
  if (!winner) return null;
  const start = rows.baseline.stats.actions,
    end = rows[winner].stats.actions;
  const tied = ids.filter(
    (k) =>
      k !== winner &&
      rows[k]?.stats?.eligible &&
      rows[k].stats.actions === end &&
      (exp.goal === "balanced" ||
        rows[k].costs[exp.goal] === rows[winner].costs[exp.goal]),
  );
  return (
    <div className="summary">
      <div className="stamp">
        <GitCompareArrows size={22} />
      </div>
      <div className="verdict">
        <strong>
          {start === end
            ? "No reduction"
            : Math.round((Math.abs(start - end) * 100) / start) +
              "% " +
              (start > end ? "fewer" : "more") +
              (web ? " navigation actions" : " purchase actions")}
        </strong>
        <span>
          {start} <ArrowRight size={13} /> {end} across {paths.length}{" "}
          {web ? (paths.length === 1 ? "link" : "links") : "scenarios"} ·{" "}
          {labels[winner]}
          {tied.length
            ? " tied with " + tied.map((k) => labels[k]).join(", ")
            : " wins"}{" "}
          ·{" "}
          {exp.mode === "nexus"
            ? Object.values(exp.rows).some((r) => r.fallback)
              ? "Nexus Auto + local fallback"
              : "Nexus Auto"
            : "Local presets"}
        </span>
      </div>
      <div className="summaryActions">
        {exp.replay && (
          <button className="smallbtn" onClick={replay}>
            <Play size={14} /> Replay
          </button>
        )}
        <button className="smallbtn" onClick={open}>
          Compare <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
function Compare({ exp, inspect }) {
  const [exported, setExported] = useState(false);
  const { desc, paths, web, download, scenarios } = useProject();
  const { rows, winner } = exp;
  return (
    <div className="note">
      <p>{rows[winner].reason}</p>
      <div className="duo">
        {[
          "baseline",
          winner === "baseline" ? (rows.evolved ? "evolved" : "A") : winner,
        ].map((k) => (
          <div key={k}>
            <button onClick={() => inspect(k)}>
              {desc(k)} <SquareArrowOutUpRight size={15} />
            </button>
            <Preview id={k} spec={rows[k].design} />
            {paths.map((key) => (
              <p className="path" key={key}>
                {web || exp.project?.id === "hydrogen" ? scenarios[key] : key}{" "}
                <b>{rows[k].costs[key]} actions</b>
              </p>
            ))}
          </div>
        ))}
      </div>
      <p>
        {web
          ? "One action per scroll or click on the static copy."
          : "One action per click or field filled."}{" "}
        Ties favor the unchanged baseline, then the evolved design. These counts
        measure scripted interactions only.
      </p>
      <div className="buttons">
        {winner !== "baseline" && (
          <button
            className="action"
            onClick={() => {
              download(exp, winner);
              setExported(true);
            }}
          >
            <Download size={16} /> {web ? "Export HTML" : "Export patch"}
          </button>
        )}
        <button
          className="smallbtn"
          onClick={() =>
            save("darwin-report.json", JSON.stringify(exp, null, 2))
          }
        >
          Download JSON
        </button>
        {exported && (
          <b className="green" role="status">
            ✓{" "}
            {web
              ? "darwin-navigation.html"
              : exp.project?.id === "hydrogen"
                ? "hydrogen-flow.patch"
                : "mono-checkout.patch"}{" "}
            exported
          </b>
        )}
      </div>
    </div>
  );
}
function App() {
  const [modal, show] = useState();
  const web = new URLSearchParams(location.search).get("case") === "python";
  const exp = web ? runs.python : runs.checkout;
  const { rows, project } = exp;
  const evolution = !web;
  const labels = {
    baseline: "Baseline",
    ...project.labels,
    evolved: "Evolved",
  };
  const desc = (k) => (k.length === 1 ? k + " · " + labels[k] : labels[k]);
  const close = () => show(),
    id = modal?.id,
    check = modal?.check;
  const inspect = (id) => show({ type: "profile", id });
  const lookup = (id) =>
    rows[id]?.design || project.presets[id] || project.base;
  const snow = !web;
  return (
    <Context.Provider value={project}>
      <div className={web ? "web" : snow ? "checkout snow" : "checkout"}>
        <header className="top">
          <div className="frame bar">
            <img src="/darwin.svg" alt="" />
            <strong>Darwin</strong>
            <div className="cases">
              <a href="/">Workspace</a><a href="/?legacy" aria-current={!web ? "page" : undefined}>
                Checkout
              </a>
              <a href="/?case=python" aria-current={web ? "page" : undefined}>
                Python.org
              </a>
            </div>
            <a
              className="repo"
              href="https://github.com/Xuefeng-Zhu/Darwin"
              rel="noopener noreferrer"
              target="_blank"
            >
              GitHub <SquareArrowOutUpRight size={14} />
            </a>
          </div>
        </header>
        <main className="frame">
          <div className="hero">
            <div>
              <h1>{project.title}</h1>
              <p>
                {web
                  ? "Find three developer resources on a read-only snapshot."
                  : "Can a faster checkout still deliver the right snowboard?"}
              </p>
            </div>
            <div className="buttons">
              <button
                className="icon"
                aria-label="Experiment settings"
                onClick={() => show({ type: "details" })}
              >
                <SlidersHorizontal size={20} />
              </button>
              {!web && (
                <button className="smallbtn" onClick={() => inspect("evolved")}>
                  Try checkout
                </button>
              )}
              <button
                className="action"
                onClick={() => show({ type: web ? "replay" : "verify" })}
              >
                <Play size={16} fill="currentColor" />
                {web ? "Play experiment" : "Run 40 checks"}
              </button>
            </div>
          </div>
          <nav>
            {tasks.map((label, index) => (
              <React.Fragment key={label}>
                {index > 0 && <i />}
                <span
                  className={
                    (exp?.phase ?? 0) === index
                      ? "active"
                      : (exp?.phase ?? 0) > index
                        ? "complete"
                        : ""
                  }
                >
                  <b>
                    {exp?.phase > index || exp?.status === "done" ? (
                      <Check size={16} />
                    ) : (
                      index + 1
                    )}
                  </b>
                  {label}
                </span>
              </React.Fragment>
            ))}
          </nav>
          {evolution ? (
            <Evolution
              exp={exp}
              project={project}
              show={show}
              inspect={inspect}
              preview={(id, spec) => <Preview id={id} spec={spec} />}
            />
          ) : (
            <div className="candidates">
              {["A", "B", "C"].map((k) => (
                <Candidate
                  key={k}
                  exp={exp}
                  id={k}
                  row={rows[k]}
                  spec={lookup(k)}
                  open={() => inspect(k)}
                />
              ))}
            </div>
          )}
          {exp?.winner && (
            <Summary
              exp={exp}
              replay={() => show({ type: "replay" })}
              open={() => show({ type: "compare" })}
            />
          )}
          <Results data={project} exp={exp} show={show} />
          {exp && (
            <details>
              <summary>
                Run log ·{" "}
                {exp.mode === "nexus"
                  ? Object.values(exp.rows).some((r) => r.fallback)
                    ? "Nexus Auto + local fallback"
                    : "Nexus Auto"
                  : "Local presets"}{" "}
                · {when(exp.started)}
              </summary>
              <p>{project.goals[exp.goal]}</p>
              {exp.events.map((e, i) => (
                <p key={i}>
                  <code>{seconds(e.ms)}</code> {e.message}
                </p>
              ))}
            </details>
          )}
          <footer>
            {web
              ? "Python.org snapshot · Recorded local presets"
              : "Recorded Nexus Auto experiment · Simulated orders only"}{" "}
            ·{" "}
            <a
              href="https://github.com/Xuefeng-Zhu/Darwin"
              target="_blank"
              rel="noopener noreferrer"
            >
              Run other URLs and models locally ↗
            </a>
          </footer>
        </main>
        {modal?.type === "verify" && (
          <Modal title="Verify checkout" close={close}>
            <Verify
              exp={exp}
              save={save}
              compare={() => show({ type: "compare" })}
            />
          </Modal>
        )}
        {modal?.type === "details" && (
          <Modal title="About this experiment" close={close}>
            <div className="note">
              <b>
                {web
                  ? "Python.org · Recorded navigation"
                  : "Shopify Hydrogen · Recorded Nexus Auto run"}
              </b>
              <p>
                {web
                  ? "Each task starts at the top of a saved Python.org page. Darwin verifies the original destination, keeps the other links and checks mobile layout. Select Replay to follow all three paths."
                  : "Nexus Auto routed B to DeepSeek and C to GLM. A used a stress-test preset after a parsing failure. Select Run 40 checks to test the saved designs again in your browser."}
              </p>
              <b>Scoring</b>
              <p>
                Every check must pass. Among eligible designs, the fewest
                actions wins. Ties favor the original design.
              </p>
              <b>Run your own experiment</b>
              <p>
                Use the local edition to import another public URL or generate
                new designs with your own Nexus key. The hosted demo uses
                recorded evidence and never calls a paid model.
              </p>
              <a
                href="https://github.com/Xuefeng-Zhu/Darwin"
                target="_blank"
                rel="noopener noreferrer"
              >
                Get the local edition ↗
              </a>
            </div>
          </Modal>
        )}
        {modal?.type === "profile" && (
          <Modal title={desc(id)} close={close} wide>
            <Profile
              id={id}
              spec={lookup(id)}
              row={rows[id]}
              exp={exp}
              base={project.base}
            />
          </Modal>
        )}
        {modal?.type === "replay" && (
          <Modal
            title={
              evolution
                ? "Checkout replay · simulated orders"
                : "Side-by-side replay"
            }
            close={close}
            wide
          >
            <Replay
              exp={exp}
              project={project}
              scenarios={project.scenarios}
              labels={labels}
            />
          </Modal>
        )}
        {modal?.type === "compare" && (
          <Modal title="Baseline vs. selected design" close={close} wide>
            <Compare exp={exp} inspect={inspect} />
          </Modal>
        )}
        {modal?.type === "proof" && (
          <Modal
            title={desc(id) + " · " + project.scenarios[check.id]}
            close={close}
            wide={evolution && !check.pass}
          >
            {evolution && !check.pass ? (
              <Failure exp={exp} id={id} check={check} />
            ) : (
              <>
                <div className="note">
                  <b className={check.pass ? "green" : "red"}>
                    {check.pass ? "Passed" : "Failed"}
                  </b>{" "}
                  ·{" "}
                  {web ? (
                    check.destination || project.title
                  ) : (
                    <>
                      {check.orders} order(s){" "}
                      {check.cents ? "· " + money(check.cents) : ""}
                    </>
                  )}
                  <p>{check.issue || check.trail.join(" → ")}</p>
                  <img
                    className="proof"
                    alt="Screenshot from the automated browser test"
                    src={
                      "/evidence/" + exp.id + "/" + id + "-" + check.id + ".jpg"
                    }
                  />
                </div>
              </>
            )}
          </Modal>
        )}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
