import * as assert from "assert";
import { Lexer } from "../language-server/ast/lexer";
import { HeaderInfo } from "../language-server/ast/tokens";

suite("Lexer Test Suite", () => {
  test("should tokenize a simple filter rule", () => {
    const input = `
Show # Basic currency
    BaseType "Chaos Orb"
    SetTextColor 255 0 0
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "NEWLINE",
        "SHOW",
        "INLINE_COMMENT",
        "NEWLINE",
        "CONDITION",
        "QUOTED_STRING",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "NEWLINE",
        "EOF",
      ]
    );

    const quotedString = tokens.find((t) => t.type === "QUOTED_STRING");
    assert.strictEqual(quotedString?.value, "Chaos Orb");
  });

  test("should tokenize a section header", () => {
    const input = `
#===============================================================================================================
# [[1000]] Currency
#===============================================================================================================
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    const headerTokens = tokens.filter((t) => t.type === "HEADER");
    assert.strictEqual(headerTokens.length, 1);
    assert.deepStrictEqual(headerTokens[0].value, {
      level: 1,
      text: "Currency",
      id: 1000,
      style: {
        border: "=",
        idStyle: "double",
        isMarkdown: false,
      },
    });
  });

  test("should tokenize special values correctly", () => {
    const input = `
Show
    Rarity Unique
    MinimapIcon 0 Red Star
    MinimapIcon 1 Green Circle
    MinimapIcon 2 Blue Diamond
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "NEWLINE",
        "SHOW",
        "NEWLINE",
        "CONDITION",
        "RARITY",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "COLOR",
        "SHAPE",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "COLOR",
        "SHAPE",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "COLOR",
        "SHAPE",
        "NEWLINE",
        "EOF",
      ]
    );

    // Check specific values
    const rarityToken = tokens.find((t) => t.type === "RARITY");
    assert.strictEqual(rarityToken?.value, "Unique");

    const colorTokens = tokens.filter((t) => t.type === "COLOR");
    assert.deepStrictEqual(
      colorTokens.map((t) => t.value),
      ["Red", "Green", "Blue"]
    );

    const shapeTokens = tokens.filter((t) => t.type === "SHAPE");
    assert.deepStrictEqual(
      shapeTokens.map((t) => t.value),
      ["Star", "Circle", "Diamond"]
    );
  });

  test("should handle comments after section headers correctly", () => {
    const input = `## Scroll of Wisdom
Show # Scroll of Wisdom below lvl 10 is important
    BaseType "Mirror"`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    // First token should be a header
    assert.strictEqual(tokens[0].type, "HEADER");

    // Show token
    assert.strictEqual(tokens[1].type, "SHOW");

    // Comment after Show should be a regular comment
    const commentToken = tokens.find((t) => t.type === "INLINE_COMMENT");
    assert.strictEqual(
      commentToken?.value,
      "Scroll of Wisdom below lvl 10 is important"
    );
  });

  test("should handle border lines with markdown level indicators", () => {
    const input = `## ---------------
# Section Title
## ---------------
Show
    BaseType "Mirror"`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.strictEqual(tokens[0].type, "HEADER");
    const header = tokens[0].value as HeaderInfo;
    assert.strictEqual(header.style.border, "-");
    assert.strictEqual(header.level, 2);
    assert.strictEqual(header.text, "Section Title");
  });
});

suite("Comment Handling Test Suite", () => {
  /** Tokenizes `input` and returns the token type stream (including EOF). */
  const tokenTypes = (input: string): string[] => {
    const lexer = new Lexer(input);
    const types: string[] = [];
    let token;
    do {
      token = lexer.nextToken();
      types.push(token.type);
    } while (token.type !== "EOF");
    return types;
  };

  test("should tokenize a single commented-out condition", () => {
    assert.deepStrictEqual(tokenTypes(`# BaseType "Chaos"`), [
      "COMMENTED_CONDITION",
      "QUOTED_STRING",
      "EOF",
    ]);
  });

  test("should tokenize a single commented-out action", () => {
    assert.deepStrictEqual(tokenTypes(`# SetFontSize 40`), [
      "COMMENTED_ACTION",
      "NUMBER",
      "EOF",
    ]);
  });

  test("should tokenize a single commented-out block keyword", () => {
    assert.deepStrictEqual(tokenTypes(`# Show`), ["COMMENTED_BLOCK", "EOF"]);
  });

  test("should keep the trailing inline comment on a commented-out line", () => {
    assert.deepStrictEqual(
      tokenTypes(`# BaseType "Chaos"   # why this is disabled`),
      ["COMMENTED_CONDITION", "QUOTED_STRING", "INLINE_COMMENT", "EOF"]
    );
  });

  test("should tokenize commented code correctly", () => {
    const input = `
Show
    BaseType "Mirror"
    # BaseType "Chaos"    # Commented condition with inline comment
# Show                    # Commented block with inline comment
#     BaseType "Scroll"   # Part of commented block
#     SetTextColor 0 0 0  # Part of commented block
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "NEWLINE",
        "SHOW",
        "NEWLINE",
        "CONDITION",
        "QUOTED_STRING",
        "NEWLINE",
        "COMMENTED_CONDITION",
        "QUOTED_STRING",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_BLOCK",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_CONDITION",
        "QUOTED_STRING",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_ACTION",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "INLINE_COMMENT",
        "NEWLINE",
        "EOF",
      ]
    );
  });

  test("should handle single line comments as markdown headers", () => {
    const input = `# Just a comment`;
    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      ["HEADER", "EOF"]
    );
  });

  test("should handle Double commented comments in block", () => {
    const input = `
# Show                         # block comment
#     #SetFontSize 40          # Double commented action
#     SetBorderColor 0 150 0   # Single commented action within block
#     Continue                 # Block level comment
`;
    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "NEWLINE",
        "COMMENTED_BLOCK",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_ACTION",
        "NUMBER",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_ACTION",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_ACTION",
        "INLINE_COMMENT",
        "NEWLINE",
        "EOF",
      ]
    );
  });

  test("should handle mixed active and commented blocks", () => {
    const input = `
Show
    BaseType "Mirror"
    # Show                     # Nested commented block
    #     BaseType "Chaos"    # Nested condition
    #     SetFontSize 40      # Nested action
    SetBackgroundColor 0 0 0   # This should still be part of the outer Show
`;
    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "NEWLINE",
        "SHOW",
        "NEWLINE",
        "CONDITION",
        "QUOTED_STRING",
        "NEWLINE",
        "COMMENTED_BLOCK",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_CONDITION",
        "QUOTED_STRING",
        "INLINE_COMMENT",
        "NEWLINE",
        "COMMENTED_ACTION",
        "NUMBER",
        "INLINE_COMMENT",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "INLINE_COMMENT",
        "NEWLINE",
        "EOF",
      ]
    );
  });

  test("should handle inline comments containing condition keywords", () => {
    const input = `Show # Salvageable Quality Normal items
    Quality > 0
    Rarity Normal
    SetBorderColor 200 200 200 255
    SetFontSize 30
    Continue
    `;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "SHOW",
        "INLINE_COMMENT",
        "NEWLINE",
        "CONDITION",
        "OPERATOR",
        "NUMBER",
        "NEWLINE",
        "CONDITION",
        "RARITY",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "NUMBER",
        "NEWLINE",
        "ACTION",
        "NUMBER",
        "NEWLINE",
        "ACTION",
        "NEWLINE",
        "EOF",
      ]
    );

    // Verify the inline comment is preserved correctly
    const commentToken = tokens.find((t) => t.type === "INLINE_COMMENT");
    assert.strictEqual(commentToken?.value, "Salvageable Quality Normal items");
  });

  test("should treat an inline comment starting with a keyword as a comment", () => {
    // The first word of the inline comment ("Quality") is a condition keyword,
    // but because the comment is inline (after `Show`) it must not be lexed as a
    // commented-out condition.
    const input = `Show # Quality and Stack Size
    Quality >= 20
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "SHOW",
        "INLINE_COMMENT",
        "NEWLINE",
        "CONDITION",
        "OPERATOR",
        "NUMBER",
        "NEWLINE",
        "EOF",
      ]
    );

    const commentToken = tokens.find((t) => t.type === "INLINE_COMMENT");
    assert.strictEqual(commentToken?.value, "Quality and Stack Size");
  });

  test("should treat a multi-# section header starting with a keyword as a header", () => {
    // Multiple leading '#'s denote a section header, not commented-out code -
    // even when the header text starts with a condition keyword ("Rarity").
    const input = `##### Rarity Items ##################
Show
    Rarity Unique
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      [
        "HEADER",
        "SHOW",
        "NEWLINE",
        "CONDITION",
        "RARITY",
        "NEWLINE",
        "EOF",
      ]
    );
  });

  test("should tokenize negative integers like MinimapIcon -1", () => {
    const input = `
Show
    MinimapIcon -1
`;

    const lexer = new Lexer(input);
    const tokens = [];
    let token;

    do {
      token = lexer.nextToken();
      tokens.push(token);
    } while (token.type !== "EOF");

    assert.deepStrictEqual(
      tokens.map((t) => t.type),
      ["NEWLINE", "SHOW", "NEWLINE", "ACTION", "NUMBER", "NEWLINE", "EOF"]
    );
    const numToken = tokens.find((t) => t.type === "NUMBER");
    assert.strictEqual(numToken?.value, -1);
  });
});
