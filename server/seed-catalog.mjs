export function seedOriginals(db) {
  const rows = [
    [
      "Prism Cellar",
      "Puzzle",
      "Separate the enchanted liquids into single-color flasks across eight cellars.",
      "Select a flask, then a matching or empty flask. Undo moves or reset the room.",
      9,
    ],
    [
      "Orchard Shift",
      "Puzzle",
      "Combine matching fruit to grow a watermelon. Each move plants a new seed.",
      "Swipe, use arrow keys or tap direction buttons. Equal fruit merge once per move.",
      12,
    ],
    [
      "Ember Keep",
      "Action",
      "Hold three mountain passes against twelve waves. Buy archers, frost towers and cannons.",
      "Tap an empty plot to build the selected tower. Tap a tower to upgrade it. Start each wave when ready.",
      11,
    ],
    [
      "Crystal Descent",
      "Adventure",
      "Collect every crystal and escape through the lift before your lamp goes out.",
      "Move with arrows, swipes or buttons. Dirt costs extra light. Pick up batteries and avoid boulders.",
      13,
    ],
  ];
  db.exec("begin immediate");
  try {
    for (const [title, genre, details, controls, n] of rows) {
      const code = "native-" + n;
      if (db.prepare("select 1 from builds where code=?").get(code)) continue;
      const id = db
        .prepare("insert into games(uid) values(0)")
        .run().lastInsertRowid;
      const version = db
        .prepare(
          "insert into builds(gid,title,genre,details,cover,code,status) values(?,?,?,?,?,?,'Live')",
        )
        .run(
          id,
          title,
          genre,
          details,
          "/cover" + n + ".webp",
          code,
        ).lastInsertRowid;
      db.prepare("update games set live=? where id=?").run(version, id);
      db.prepare(
        "insert into launch values(?,'Full','HTML5',?,'Desktop, tablet and phone',null)",
      ).run(code, controls);
    }
    db.exec("commit");
  } catch (e) {
    db.exec("rollback");
    throw e;
  }
}
