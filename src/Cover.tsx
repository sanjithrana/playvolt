import React from "react";

const inks = [
  ["#172c40", "#4f9695", "#ffbd70"],
  ["#481b36", "#bd5060", "#ffd29c"],
  ["#122f28", "#459478", "#ffcf67"],
  ["#202044", "#776aa4", "#ffb98e"],
  ["#48231b", "#c2663d", "#fadc8b"],
  ["#10294b", "#35739e", "#f5dbb7"],
  ["#351b2a", "#925573", "#fdb0a2"],
  ["#153747", "#57988b", "#e8d896"],
];
export function Cover({ x }) {
  const title = x.title.split(/;|:| \(|, Complete/)[0],
    audio = x.format === "audio";
  const seed =
    Array.from<string>(title).reduce(
      (n, c) => (n * 31 + c.charCodeAt(0)) % 65521,
      0,
    ) + (audio ? 11 : 0);
  const [dark, mid, light] = inks[seed % inks.length];
  const sky = React.useId().replace(/[^a-zA-Z0-9]/g, "") + "sky";
  const author = x.author
    .split(", ")
    .slice(0, 2)
    .reverse()
    .join(" ")
    .replace(/\d+-\d+ /, "");
  const night =
    /Dracula|Frankenstein|Jekyll|Moonstone|Haunted|Sleepy|Heights/.test(title);
  const garden =
    /Garden|Emma|Pride|Persuasion|Awakening|Sensibility|Fables|Little Women|Mansfield/.test(
      title,
    );
  const city = /Cities|Christmas|Expectations|Middlemarch|Abbey/.test(title);
  const water = /Sawyer|Heart|Red Badge|Sea/.test(title);
  return (
    <div
      className={"folio" + (audio ? " audible" : "")}
      style={{ background: dark }}
    >
      <svg
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={sky} x2="0" y2="1">
            <stop stopColor={dark} />
            <stop offset=".5" stopColor={mid} />
            <stop offset=".84" stopColor={light} />
          </linearGradient>
        </defs>
        <rect width="300" height="400" fill={"url(#" + sky + ")"} />
        {Array.from({ length: 47 }, (_, i) => (
          <circle
            key={i}
            cx={(seed + i * 73) % 300}
            cy={70 + ((seed * i + 19 * i * i) % 183)}
            r={i % 5 === 0 ? 1.65 : 0.8}
            fill={light}
          />
        ))}
        <circle fill={light} cx={115 + (seed % 71)} cy="223" r="74" />
        <g fill={mid}>
          {city ? (
            Array.from({ length: 16 }, (_, i) => (
              <g
                key={i}
                transform={
                  "translate(" + i * 20 + " " + (222 + ((seed * i) % 54)) + ")"
                }
              >
                <path d="M0 100V0L10 -12 20 0V100Z" />
                <path
                  stroke={light}
                  strokeDasharray="6 6"
                  strokeWidth="4"
                  d="M6 5v39m8 -39v39"
                />
              </g>
            ))
          ) : (
            <path
              d={
                night
                  ? "M0 280L80 200 115 242 206 174 300 250V400H0Z"
                  : "M0 238Q60 212 154 273Q267 190 300 232V400H0Z"
              }
            />
          )}
        </g>
        <g fill={dark}>
          {water ? (
            <>
              <path d="M0 274Q90 262 150 278T300 273V400H0Z" />
              <path d="M92 279L204 279 182 294H110ZM146 269V170L95 270ZM154 270V190L197 270Z" />
              {[295, 306, 319, 336].map((y) => (
                <path
                  key={y}
                  d={"M" + ((y % 8) * 9 + 50) + " " + y + "h94"}
                  stroke={light}
                  strokeWidth="2"
                />
              ))}
            </>
          ) : (
            <path d="M0 268Q82 311 154 285T300 266V400H0Z" />
          )}
          {/Alice|Looking/.test(title) ? (
            <g transform="translate(146 260)">
              <ellipse rx="34" ry="41" />
              <circle cy="-38" r="24" />
              <ellipse
                rx="8"
                ry="36"
                transform="translate(-13 -85) rotate(-16)"
              />
              <ellipse rx="9" ry="37" transform="translate(9 -85) rotate(9)" />
              <circle cx="15" cy="-42" r="3" fill={light} />
              <circle cx="-34" cy="8" r="12" />
            </g>
          ) : /Beauty/.test(title) ? (
            <path d="M75 309Q123 258 110 211L94 227Q85 183 134 183L144 160 151 185 166 168 168 195 214 243 199 259 153 240Q140 268 200 303Z" />
          ) : city || night || /Ivanhoe|King|World/.test(title) ? (
            <g>
              <path d="M95 302V222L108 184 121 222V242H144V183L157 136 170 183V218H183V201L194 175 205 201V307Z" />
              <path
                d="M157 192V230M109 229V263M194 213V263"
                stroke={light}
                strokeDasharray="10 11"
                strokeWidth="5"
              />
            </g>
          ) : (
            !water && (
              <g>
                <path d="M87 303V252L150 205 210 252V303ZM117 231V202H128V230Z" />
                <path d="M115 260h14v17h-14zM168 260h14v17h-14z" fill={light} />
              </g>
            )
          )}
          {[0, 1].map((side) => (
            <g
              key={side}
              transform={side ? "translate(300 0) scale(-1 1)" : ""}
            >
              {Array.from({ length: 5 }, (_, i) => (
                <g
                  key={i}
                  transform={
                    "translate(" +
                    i * 18 +
                    " " +
                    (169 + ((seed + i * 29 + side * 8) % 60) + i * 15) +
                    ")"
                  }
                >
                  <path d="M0 0L-19 53H-11L-28 82H-16L-34 115H34L16 82H28L11 53H19Z" />
                </g>
              ))}
            </g>
          ))}
        </g>
        {garden &&
          [0, 1].map((side) => (
            <g
              key={side}
              transform={side ? "translate(300 0) scale(-1 1)" : ""}
            >
              {Array.from({ length: 13 }, (_, i) => (
                <g
                  key={i}
                  transform={
                    "translate(" +
                    (12 + ((i * 27) % 93)) +
                    " " +
                    (244 + ((i * 33) % 86)) +
                    ") rotate(" +
                    i * 37 +
                    ")"
                  }
                >
                  {[0, 72, 144, 216, 288].map((deg) => (
                    <ellipse
                      key={deg}
                      cy="-8"
                      rx="6"
                      ry="9"
                      transform={"rotate(" + deg + ")"}
                      fill={i % 2 ? light : mid}
                    />
                  ))}
                  <circle r="4" fill={dark} />
                </g>
              ))}
            </g>
          ))}
        <rect
          x="10"
          y="10"
          width="280"
          height="380"
          fill="none"
          stroke={light}
          opacity=".6"
        />
      </svg>
      <div
        className="folioTitle"
        style={{
          fontSize:
            title.length > 29 ? "9cqw" : title.length > 18 ? "10cqw" : "12cqw",
        }}
      >
        {title}
      </div>
      <div className="folioAuthor" style={{ color: light }}>
        {author}
      </div>
    </div>
  );
}
