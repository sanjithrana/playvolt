import sharp from "sharp";
export async function firstEditions(db) {
  if (db.prepare("select id from editions where id=-1").get()) return;
  const frames = [];
  for (let i = 0; i < 3; i++) {
    const text = [
      "At sunset, Tara flew the last kite in Jaipur.",
      "The thread snapped. A tiny star fell out.",
      "She tied it back. The whole sky followed.",
    ][i];
    const stars = Array.from(
      { length: i === 2 ? 75 : 9 },
      (_, n) =>
        '<circle cx="' +
        ((n * 103) % 700) +
        '" cy="' +
        ((n * 239) % 500) +
        '" r="' +
        ((n % 4) + 1) +
        '" fill="#ffe9b0"/>',
    ).join("");
    const roofs = Array.from(
      { length: 11 },
      (_, n) =>
        '<g transform="translate(' +
        n * 68 +
        " " +
        (580 + ((n * 171) % 118)) +
        ')"><path fill="#19204b" d="M0 300V0Q34 -70 71 0V300"/><rect x="18" y="24" width="19" height="34" rx="9" fill="#ffbd56"/></g>',
    ).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="900"><defs><linearGradient id="d" x2="0" y2="1"><stop stop-color="#161140"/><stop offset="1" stop-color="${["#ff9160", "#bb539d", "#199aaa"][i]}"/></linearGradient></defs><rect width="720" height="900" fill="url(#d)"/><circle cx="171" cy="380" r="108" fill="#ffde90"/>${stars}${roofs}<path d="M148 692 Q395 548 450 255" fill="none" stroke="#ffe8be" stroke-width="3" stroke-dasharray="${i === 1 ? "50 32" : "500 0"}"/><g transform="translate(450 256) rotate(24)"><path d="M0 -129L101 -22L0 141L-101 -22Z" fill="#ff485e"/><path d="M0 -129V141L-101 -22Z" fill="#ffb634"/><path d="M-101 -22Q0 -65 101 -22" fill="none" stroke="#fff1c5" stroke-width="6"/></g><rect x="25" y="762" width="670" height="105" rx="12" fill="#fcf0d7"/><text x="360" y="825" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#161140">${text}</text></svg>`;
    frames.push(
      "data:image/webp;base64," +
        (await sharp(Buffer.from(svg)).webp().toBuffer()).toString("base64"),
    );
  }
  const books = [
    [
      "Comic",
      "The Kite Keeper",
      "Fantasy",
      "A rooftop adventure in Jaipur.",
      frames,
    ],
    [
      "Interactive",
      "The Last Local",
      "Mystery",
      "Choose the ending to a midnight train ride.",
      [
        "A train rolls into an empty station. Your ticket says Tomorrow. The conductor offers you two keys.\n[Take the brass key](2)\n[Take the silver key](3)",
        "The brass key opens the station clock. You wind it back one hour and make it home for dinner.\n[Start again](1)",
        "The silver key opens a carriage full of lost things. On the first shelf sits your grandmother’s old harmonica, still warm.\n[Start again](1)",
      ],
    ],
    [
      "Novel",
      "Monsoon Radio",
      "Fiction",
      "A broadcast from a village that went silent.",
      [
        "The first rain came through the radio three days before it reached the fields. Meera held the little box against her ear. Between two bursts of static she heard someone calling out the names of wells.",
        "By morning she had drawn a map. Where the last name fell, there was a circle of dry stones behind the school. She lifted one. Below it, something cool and clear was singing.",
      ],
    ],
    [
      "Asset",
      "Kite Keeper • panel pack",
      "Backgrounds",
      "Three WebP illustrations for use in your own projects. Credit PlayVolt Originals.",
      frames,
    ],
  ];
  db.exec("begin immediate");
  try {
    books.forEach(([kind, title, genre, summary, pages], i) => {
      db.prepare(
        "insert or ignore into editions(id,uid,kind,title,chapter,lang,genre,summary,price,status) values(?,-1,?,?,'01','English',?,?,0,'Live')",
      ).run(-1 - i, kind, title, genre, summary);
      pages.forEach((body, j) =>
        db
          .prepare("insert or ignore into panels values(?,?,?)")
          .run(-1 - i, j, body),
      );
    });
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
