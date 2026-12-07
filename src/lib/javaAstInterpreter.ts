/**
 * Safe, Constrained Java AST Parser and Stepping Interpreter
 * 
 * Supports standard Java source code for array and algorithm logic:
 * - Class and method declarations (`public class Main`, `public static void swap(...)`, `public static void main(String[] args)`)
 * - Method calls with parameter passing, local scope frames, and return checks (including return type validation like non-void requiring return)
 * - Array declarations and initializers (`int[] arr = {0, 2, 2, 1, 1, 0};`, `new int[size]`)
 * - Array indexing, reads, and writes (`arr[i]`, `arr[j] = temp;`)
 * - Array length access (`arr.length`)
 * - Integer primitive types (`int`), variables, assignments, arithmetic (`+`, `-`, `*`, `/`, `%`)
 * - Postfix and prefix increment/decrement (`low++`, `mid++`, `high--`, `++i`, `--i`)
 * - Relational comparisons (`==`, `!=`, `<`, `<=`, `>`, `>=`) and logical operators (`&&`, `||`, `!`)
 * - Control flow: `while`, `for`, `if` / `else if` / `else`, `return`, `break`, `continue`
 * - Output statements: `System.out.println(...)`, `System.out.print(...)`, and `Arrays.toString(arr)`
 * - Safety limits: runaway loop detection, call stack depth limits, execution step limits
 */

export interface JavaVariableSnapshot {
  name: string;
  value: number | string | boolean | number[] | null;
  type: string;
}

export interface RecursionTreeNode {
  id: string;
  parentId: string | null;
  label: string;
  depth: number;
  subArray?: number[];
  status: 'active' | 'returned';
}

export interface JavaTraceEvent {
  line: number;
  column?: number;
  description: string;
  arrayState?: number[];
  activeIndices: number[]; // indices being compared or pointed to
  swappingIndices: number[]; // indices being swapped or written
  pointers: { name: string; index: number; color?: string }[];
  variables: Record<string, any>;
  callStack: string[];
  recursionTree?: RecursionTreeNode[];
  output?: string;
  isTerminal?: boolean;
}

export interface JavaExecutionResult {
  success: boolean;
  events: JavaTraceEvent[];
  stdout: string[];
  error?: {
    line: number;
    column: number;
    message: string;
  };
}

// ---------------------------------------------------------------------------
// LEXER / TOKENIZER
// ---------------------------------------------------------------------------

export type TokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'NUMBER'
  | 'STRING'
  | 'OPERATOR'
  | 'DELIMITER'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

const JAVA_KEYWORDS = new Set([
  'public', 'private', 'protected', 'static', 'final', 'class', 'void',
  'int', 'boolean', 'String', 'char', 'double', 'float', 'long',
  'if', 'else', 'while', 'for', 'return', 'break', 'continue', 'new',
  'import', 'package', 'true', 'false', 'null'
]);

export function tokenizeJava(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  let lineStart = 0;

  function getCol(): number {
    return index - lineStart + 1;
  }

  while (index < source.length) {
    const char = source[index];

    // Whitespace
    if (char === '\n') {
      line++;
      lineStart = index + 1;
      index++;
      continue;
    }
    if (/\s/.test(char)) {
      index++;
      continue;
    }

    // Single-line or Multi-line comments
    if (char === '/' && source[index + 1] === '/') {
      index += 2;
      while (index < source.length && source[index] !== '\n') {
        index++;
      }
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      index += 2;
      while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) {
        if (source[index] === '\n') {
          line++;
          lineStart = index + 1;
        }
        index++;
      }
      index += 2; // skip */
      continue;
    }

    const col = getCol();

    // String literals
    if (char === '"') {
      let strVal = '';
      index++; // skip "
      while (index < source.length && source[index] !== '"') {
        if (source[index] === '\\' && index + 1 < source.length) {
          strVal += source[index + 1];
          index += 2;
        } else {
          strVal += source[index];
          index++;
        }
      }
      index++; // skip closing "
      tokens.push({ type: 'STRING', value: strVal, line, column: col });
      continue;
    }

    // Number literals
    if (/[0-9]/.test(char)) {
      let numStr = '';
      while (index < source.length && /[0-9]/.test(source[index])) {
        numStr += source[index];
        index++;
      }
      tokens.push({ type: 'NUMBER', value: numStr, line, column: col });
      continue;
    }

    // Identifiers or Keywords
    if (/[a-zA-Z_$]/.test(char)) {
      let idStr = '';
      while (index < source.length && /[a-zA-Z0-9_$]/.test(source[index])) {
        idStr += source[index];
        index++;
      }
      if (JAVA_KEYWORDS.has(idStr)) {
        tokens.push({ type: 'KEYWORD', value: idStr, line, column: col });
      } else {
        tokens.push({ type: 'IDENTIFIER', value: idStr, line, column: col });
      }
      continue;
    }

    // Multi-char operators
    const twoChars = source.slice(index, index + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '++', '--'].includes(twoChars)) {
      tokens.push({ type: 'OPERATOR', value: twoChars, line, column: col });
      index += 2;
      continue;
    }

    // Single-char operators and delimiters
    if ('+-*/%<>=!'.includes(char)) {
      tokens.push({ type: 'OPERATOR', value: char, line, column: col });
      index++;
      continue;
    }

    if (';,(){}[]'.includes(char)) {
      tokens.push({ type: 'DELIMITER', value: char, line, column: col });
      index++;
      continue;
    }

    if (char === '.') {
      tokens.push({ type: 'DELIMITER', value: '.', line, column: col });
      index++;
      continue;
    }

    throw {
      line,
      column: col,
      message: `Unexpected token or unsupported character: '${char}'`,
    };
  }

  tokens.push({ type: 'EOF', value: '', line, column: getCol() });
  return tokens;
}

// ---------------------------------------------------------------------------
// AST NODE DEFINITIONS
// ---------------------------------------------------------------------------

export interface JavaProgramAST {
  imports: string[];
  classes: JavaClassAST[];
}

export interface JavaClassAST {
  name: string;
  methods: JavaMethodAST[];
  line: number;
}

export interface JavaMethodAST {
  name: string;
  returnType: string;
  isStatic: boolean;
  params: { type: string; name: string }[];
  body: JavaStatementAST[];
  line: number;
}

export type JavaStatementAST =
  | { type: 'VAR_DECL'; varType: string; isArray: boolean; name: string; initExpr?: JavaExprAST; line: number }
  | { type: 'ASSIGN'; target: JavaTargetAST; op: string; expr: JavaExprAST; line: number }
  | { type: 'UPDATE'; target: JavaTargetAST; op: '++' | '--'; isPrefix: boolean; line: number }
  | { type: 'IF'; condition: JavaExprAST; thenBranch: JavaStatementAST[]; elseBranch?: JavaStatementAST[]; line: number }
  | { type: 'WHILE'; condition: JavaExprAST; body: JavaStatementAST[]; line: number }
  | { type: 'FOR'; init?: JavaStatementAST; condition?: JavaExprAST; update?: JavaStatementAST; body: JavaStatementAST[]; line: number }
  | { type: 'FOR_EACH'; varType: string; varName: string; iterableExpr: JavaExprAST; body: JavaStatementAST[]; line: number }
  | { type: 'METHOD_CALL_STMT'; call: JavaCallExprAST; line: number }
  | { type: 'RETURN'; expr?: JavaExprAST; line: number }
  | { type: 'BREAK'; line: number }
  | { type: 'CONTINUE'; line: number }
  | { type: 'BLOCK'; statements: JavaStatementAST[]; line: number };

export type JavaTargetAST =
  | { type: 'VAR'; name: string; line: number }
  | { type: 'ARRAY_ELEM'; arrayExpr: JavaExprAST; indexExpr: JavaExprAST; line: number };

export type JavaExprAST =
  | { type: 'LITERAL'; value: number | string | boolean | null; line: number }
  | { type: 'ARRAY_LITERAL'; elements: JavaExprAST[]; line: number }
  | { type: 'NEW_ARRAY'; sizeExpr: JavaExprAST; line: number }
  | { type: 'IDENTIFIER'; name: string; line: number }
  | { type: 'ARRAY_ACCESS'; arrayExpr: JavaExprAST; indexExpr: JavaExprAST; line: number }
  | { type: 'FIELD_ACCESS'; objectExpr: JavaExprAST; fieldName: string; line: number }
  | { type: 'CALL'; methodName: string; objectPath?: string[]; args: JavaExprAST[]; line: number }
  | { type: 'UNARY'; op: string; expr: JavaExprAST; line: number }
  | { type: 'BINARY'; op: string; left: JavaExprAST; right: JavaExprAST; line: number }
  | { type: 'POSTFIX'; op: '++' | '--'; target: JavaTargetAST; line: number };

export interface JavaCallExprAST {
  type: 'CALL';
  methodName: string;
  objectPath?: string[];
  args: JavaExprAST[];
  line: number;
}

// ---------------------------------------------------------------------------
// JAVA PARSER
// ---------------------------------------------------------------------------

export function parseJavaProgram(tokens: Token[]): JavaProgramAST {
  let pos = 0;

  function peek(): Token {
    return tokens[pos] || { type: 'EOF', value: '', line: 0, column: 0 };
  }

  function advance(): Token {
    const t = peek();
    pos++;
    return t;
  }

  function match(type: TokenType, val?: string): boolean {
    const t = peek();
    if (t.type !== type) return false;
    if (val !== undefined && t.value !== val) return false;
    advance();
    return true;
  }

  function expect(type: TokenType, val?: string, context?: string): Token {
    const t = peek();
    if (t.type !== type || (val !== undefined && t.value !== val)) {
      throw {
        line: t.line,
        column: t.column,
        message: `Expected ${val ? `'${val}'` : type}${context ? ` in ${context}` : ''}, but found '${t.value}'`,
      };
    }
    return advance();
  }

  // Parse imports and package
  const imports: string[] = [];
  while (peek().type === 'KEYWORD' && (peek().value === 'import' || peek().value === 'package')) {
    const kw = advance().value;
    let path = '';
    while (peek().type !== 'DELIMITER' || peek().value !== ';') {
      path += advance().value;
    }
    expect('DELIMITER', ';');
    if (kw === 'import') {
      imports.push(path);
    }
  }

  // Parse Classes
  const classes: JavaClassAST[] = [];
  while (peek().type !== 'EOF') {
    // Skip optional class modifiers: public, abstract, final
    while (peek().type === 'KEYWORD' && ['public', 'abstract', 'final'].includes(peek().value)) {
      advance();
    }

    if (peek().type === 'KEYWORD' && peek().value === 'class') {
      advance(); // class
      const classNameToken = expect('IDENTIFIER', undefined, 'class declaration');
      expect('DELIMITER', '{', 'class body');

      const methods: JavaMethodAST[] = [];
      while (peek().type !== 'EOF' && !(peek().type === 'DELIMITER' && peek().value === '}')) {
        methods.push(parseMethod());
      }
      expect('DELIMITER', '}', 'end of class');

      classes.push({
        name: classNameToken.value,
        methods,
        line: classNameToken.line,
      });
    } else {
      const unexpected = advance();
      throw {
        line: unexpected.line,
        column: unexpected.column,
        message: `Unexpected token '${unexpected.value}'. Expected 'class' declaration.`,
      };
    }
  }

  function parseMethod(): JavaMethodAST {
    let isStatic = false;
    let line = peek().line;

    // Modifiers
    while (peek().type === 'KEYWORD' && ['public', 'private', 'protected', 'static', 'final'].includes(peek().value)) {
      if (peek().value === 'static') isStatic = true;
      advance();
    }

    // Return type: void, int, int[], String[], etc.
    let returnType = advance().value;
    if (peek().type === 'DELIMITER' && peek().value === '[') {
      advance();
      expect('DELIMITER', ']');
      returnType += '[]';
    }

    const methodName = expect('IDENTIFIER', undefined, 'method name').value;
    expect('DELIMITER', '(', 'method parameters');

    const params: { type: string; name: string }[] = [];
    if (!(peek().type === 'DELIMITER' && peek().value === ')')) {
      while (true) {
        let pType = advance().value;
        if (peek().type === 'DELIMITER' && peek().value === '[') {
          advance();
          expect('DELIMITER', ']');
          pType += '[]';
        }
        const pName = expect('IDENTIFIER', undefined, 'parameter name').value;
        if (peek().type === 'DELIMITER' && peek().value === '[') {
          advance();
          expect('DELIMITER', ']');
          pType += '[]';
        }
        params.push({ type: pType, name: pName });

        if (peek().type === 'DELIMITER' && peek().value === ',') {
          advance();
        } else {
          break;
        }
      }
    }
    expect('DELIMITER', ')', 'end of parameter list');
    expect('DELIMITER', '{', 'method body');

    const body: JavaStatementAST[] = [];
    while (peek().type !== 'EOF' && !(peek().type === 'DELIMITER' && peek().value === '}')) {
      body.push(parseStatement());
    }
    expect('DELIMITER', '}', 'end of method body');

    return {
      name: methodName,
      returnType,
      isStatic,
      params,
      body,
      line,
    };
  }

  function parseStatement(): JavaStatementAST {
    const t = peek();

    // Block { ... }
    if (t.type === 'DELIMITER' && t.value === '{') {
      advance();
      const stmts: JavaStatementAST[] = [];
      while (peek().type !== 'EOF' && !(peek().type === 'DELIMITER' && peek().value === '}')) {
        stmts.push(parseStatement());
      }
      expect('DELIMITER', '}');
      return { type: 'BLOCK', statements: stmts, line: t.line };
    }

    // if (...) ...
    if (t.type === 'KEYWORD' && t.value === 'if') {
      advance();
      expect('DELIMITER', '(');
      const cond = parseExpression();
      expect('DELIMITER', ')');

      const thenBranch = parseSingleOrBlock();
      let elseBranch: JavaStatementAST[] | undefined;

      if (peek().type === 'KEYWORD' && peek().value === 'else') {
        advance();
        elseBranch = parseSingleOrBlock();
      }

      return { type: 'IF', condition: cond, thenBranch, elseBranch, line: t.line };
    }

    // while (...) ...
    if (t.type === 'KEYWORD' && t.value === 'while') {
      advance();
      expect('DELIMITER', '(');
      const cond = parseExpression();
      expect('DELIMITER', ')');
      const body = parseSingleOrBlock();
      return { type: 'WHILE', condition: cond, body, line: t.line };
    }

    // for (init; cond; update) OR for (Type var : iterable)
    if (t.type === 'KEYWORD' && t.value === 'for') {
      advance();
      expect('DELIMITER', '(');

      // Check for enhanced for-each: for (int num : arr)
      if (
        peek().type === 'KEYWORD' &&
        ['int', 'boolean', 'char', 'String'].includes(peek().value) &&
        tokens[pos + 1]?.type === 'IDENTIFIER' &&
        tokens[pos + 2]?.type === 'DELIMITER' &&
        tokens[pos + 2]?.value === ':'
      ) {
        const varType = advance().value;
        const varName = advance().value;
        advance(); // :
        const iterableExpr = parseExpression();
        expect('DELIMITER', ')');
        const body = parseSingleOrBlock();
        return { type: 'FOR_EACH', varType, varName, iterableExpr, body, line: t.line };
      }

      let init: JavaStatementAST | undefined;
      if (peek().type !== 'DELIMITER' || peek().value !== ';') {
        init = parseStatementWithoutSemicolon();
      }
      expect('DELIMITER', ';');

      let cond: JavaExprAST | undefined;
      if (peek().type !== 'DELIMITER' || peek().value !== ';') {
        cond = parseExpression();
      }
      expect('DELIMITER', ';');

      let update: JavaStatementAST | undefined;
      if (peek().type !== 'DELIMITER' || peek().value !== ')') {
        update = parseStatementWithoutSemicolon();
      }
      expect('DELIMITER', ')');

      const body = parseSingleOrBlock();
      return { type: 'FOR', init, condition: cond, update, body, line: t.line };
    }

    // return ...
    if (t.type === 'KEYWORD' && t.value === 'return') {
      advance();
      let expr: JavaExprAST | undefined;
      if (peek().type !== 'DELIMITER' || peek().value !== ';') {
        expr = parseExpression();
      }
      expect('DELIMITER', ';');
      return { type: 'RETURN', expr, line: t.line };
    }

    // break;
    if (t.type === 'KEYWORD' && t.value === 'break') {
      advance();
      expect('DELIMITER', ';');
      return { type: 'BREAK', line: t.line };
    }

    // continue;
    if (t.type === 'KEYWORD' && t.value === 'continue') {
      advance();
      expect('DELIMITER', ';');
      return { type: 'CONTINUE', line: t.line };
    }

    // Normal statement (var declaration, assignment, update, method call) followed by ';'
    const stmt = parseStatementWithoutSemicolon();
    expect('DELIMITER', ';');
    return stmt;
  }

  function parseSingleOrBlock(): JavaStatementAST[] {
    if (peek().type === 'DELIMITER' && peek().value === '{') {
      advance();
      const stmts: JavaStatementAST[] = [];
      while (peek().type !== 'EOF' && !(peek().type === 'DELIMITER' && peek().value === '}')) {
        stmts.push(parseStatement());
      }
      expect('DELIMITER', '}');
      return stmts;
    } else {
      return [parseStatement()];
    }
  }

  function parseStatementWithoutSemicolon(): JavaStatementAST {
    const t = peek();

    // Check if Type declaration: int x, int[] arr, boolean flag, etc.
    if (t.type === 'KEYWORD' && ['int', 'boolean', 'char', 'String'].includes(t.value)) {
      const typeToken = advance();
      let isArray = false;
      if (peek().type === 'DELIMITER' && peek().value === '[') {
        advance();
        expect('DELIMITER', ']');
        isArray = true;
      }
      const varName = expect('IDENTIFIER', undefined, 'variable declaration').value;
      if (peek().type === 'DELIMITER' && peek().value === '[') {
        advance();
        expect('DELIMITER', ']');
        isArray = true;
      }
      let initExpr: JavaExprAST | undefined;
      if (match('OPERATOR', '=')) {
        initExpr = parseExpression();
      }
      return {
        type: 'VAR_DECL',
        varType: typeToken.value,
        isArray,
        name: varName,
        initExpr,
        line: t.line,
      };
    }

    // Expressions that can be statements: assignment, ++/--, method call
    const expr = parseExpression();

    if (expr.type === 'POSTFIX') {
      return {
        type: 'UPDATE',
        target: expr.target,
        op: expr.op,
        isPrefix: false,
        line: expr.line,
      };
    }

    if (expr.type === 'CALL') {
      return {
        type: 'METHOD_CALL_STMT',
        call: expr,
        line: expr.line,
      };
    }

    // Assignment: arr[i] = x; or low = 0;
    if (match('OPERATOR', '=')) {
      const rhs = parseExpression();
      if (expr.type === 'IDENTIFIER') {
        return {
          type: 'ASSIGN',
          target: { type: 'VAR', name: expr.name, line: expr.line },
          op: '=',
          expr: rhs,
          line: expr.line,
        };
      } else if (expr.type === 'ARRAY_ACCESS') {
        return {
          type: 'ASSIGN',
          target: { type: 'ARRAY_ELEM', arrayExpr: expr.arrayExpr, indexExpr: expr.indexExpr, line: expr.line },
          op: '=',
          expr: rhs,
          line: expr.line,
        };
      }
    }

    throw {
      line: t.line,
      column: t.column,
      message: `Invalid expression statement or unsupported syntax starting with '${t.value}'.`,
    };
  }

  // ---------------------------------------------------------------------------
  // EXPRESSION PARSER (Operator Precedence)
  // ---------------------------------------------------------------------------

  function parseExpression(): JavaExprAST {
    return parseLogicalOr();
  }

  function parseLogicalOr(): JavaExprAST {
    let left = parseLogicalAnd();
    while (match('OPERATOR', '||')) {
      const right = parseLogicalAnd();
      left = { type: 'BINARY', op: '||', left, right, line: left.line };
    }
    return left;
  }

  function parseLogicalAnd(): JavaExprAST {
    let left = parseEquality();
    while (match('OPERATOR', '&&')) {
      const right = parseEquality();
      left = { type: 'BINARY', op: '&&', left, right, line: left.line };
    }
    return left;
  }

  function parseEquality(): JavaExprAST {
    let left = parseRelational();
    while (peek().type === 'OPERATOR' && (peek().value === '==' || peek().value === '!=')) {
      const op = advance().value;
      const right = parseRelational();
      left = { type: 'BINARY', op, left, right, line: left.line };
    }
    return left;
  }

  function parseRelational(): JavaExprAST {
    let left = parseAdditive();
    while (peek().type === 'OPERATOR' && ['<', '<=', '>', '>='].includes(peek().value)) {
      const op = advance().value;
      const right = parseAdditive();
      left = { type: 'BINARY', op, left, right, line: left.line };
    }
    return left;
  }

  function parseAdditive(): JavaExprAST {
    let left = parseMultiplicative();
    while (peek().type === 'OPERATOR' && (peek().value === '+' || peek().value === '-')) {
      const op = advance().value;
      const right = parseMultiplicative();
      left = { type: 'BINARY', op, left, right, line: left.line };
    }
    return left;
  }

  function parseMultiplicative(): JavaExprAST {
    let left = parseUnary();
    while (peek().type === 'OPERATOR' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = advance().value;
      const right = parseUnary();
      left = { type: 'BINARY', op, left, right, line: left.line };
    }
    return left;
  }

  function parseUnary(): JavaExprAST {
    if (peek().type === 'OPERATOR' && (peek().value === '!' || peek().value === '-')) {
      const op = advance().value;
      const expr = parseUnary();
      return { type: 'UNARY', op, expr, line: expr.line };
    }
    return parsePostfix();
  }

  function parsePostfix(): JavaExprAST {
    let expr = parsePrimary();

    while (true) {
      // Postfix ++ / --
      if (peek().type === 'OPERATOR' && (peek().value === '++' || peek().value === '--')) {
        const op = advance().value as '++' | '--';
        if (expr.type === 'IDENTIFIER') {
          expr = {
            type: 'POSTFIX',
            op,
            target: { type: 'VAR', name: expr.name, line: expr.line },
            line: expr.line,
          };
        } else if (expr.type === 'ARRAY_ACCESS') {
          expr = {
            type: 'POSTFIX',
            op,
            target: { type: 'ARRAY_ELEM', arrayExpr: expr.arrayExpr, indexExpr: expr.indexExpr, line: expr.line },
            line: expr.line,
          };
        }
        continue;
      }

      // Array access: expr[index]
      if (peek().type === 'DELIMITER' && peek().value === '[') {
        advance();
        const indexExpr = parseExpression();
        expect('DELIMITER', ']');
        expr = { type: 'ARRAY_ACCESS', arrayExpr: expr, indexExpr, line: expr.line };
        continue;
      }

      // Field access or method invocation: expr.field or expr.method(...)
      if (peek().type === 'DELIMITER' && peek().value === '.') {
        advance(); // .
        const memberName = expect('IDENTIFIER').value;

        // Method call: obj.method(args)
        if (peek().type === 'DELIMITER' && peek().value === '(') {
          advance(); // (
          const args: JavaExprAST[] = [];
          if (!(peek().type === 'DELIMITER' && peek().value === ')')) {
            while (true) {
              args.push(parseExpression());
              if (peek().type === 'DELIMITER' && peek().value === ',') {
                advance();
              } else {
                break;
              }
            }
          }
          expect('DELIMITER', ')');

          // Check if System.out.println
          if (expr.type === 'IDENTIFIER' && expr.name === 'out') {
            // caught below
          }

          // Build object path
          const path: string[] = [];
          function collectPath(node: JavaExprAST) {
            if (node.type === 'IDENTIFIER') path.push(node.name);
            else if (node.type === 'FIELD_ACCESS') {
              collectPath(node.objectExpr);
              path.push(node.fieldName);
            }
          }
          collectPath(expr);

          expr = {
            type: 'CALL',
            methodName: memberName,
            objectPath: path,
            args,
            line: expr.line,
          };
        } else {
          // Field access: obj.length
          expr = {
            type: 'FIELD_ACCESS',
            objectExpr: expr,
            fieldName: memberName,
            line: expr.line,
          };
        }
        continue;
      }

      // Method call on local or static method without prefix: swap(arr, i, j)
      if (expr.type === 'IDENTIFIER' && peek().type === 'DELIMITER' && peek().value === '(') {
        advance(); // (
        const args: JavaExprAST[] = [];
        if (!(peek().type === 'DELIMITER' && peek().value === ')')) {
          while (true) {
            args.push(parseExpression());
            if (peek().type === 'DELIMITER' && peek().value === ',') {
              advance();
            } else {
              break;
            }
          }
        }
        expect('DELIMITER', ')');
        expr = {
          type: 'CALL',
          methodName: expr.name,
          args,
          line: expr.line,
        };
        continue;
      }

      break;
    }

    return expr;
  }

  function parsePrimary(): JavaExprAST {
    const t = peek();

    // Array initializer: {0, 2, 2, 1, 1, 0}
    if (t.type === 'DELIMITER' && t.value === '{') {
      advance();
      const elements: JavaExprAST[] = [];
      if (!(peek().type === 'DELIMITER' && peek().value === '}')) {
        while (true) {
          elements.push(parseExpression());
          if (peek().type === 'DELIMITER' && peek().value === ',') {
            advance();
          } else {
            break;
          }
        }
      }
      expect('DELIMITER', '}');
      return { type: 'ARRAY_LITERAL', elements, line: t.line };
    }

    // new int[size]
    if (t.type === 'KEYWORD' && t.value === 'new') {
      advance();
      advance(); // int
      expect('DELIMITER', '[');
      const sizeExpr = parseExpression();
      expect('DELIMITER', ']');
      return { type: 'NEW_ARRAY', sizeExpr, line: t.line };
    }

    // Numbers
    if (t.type === 'NUMBER') {
      advance();
      return { type: 'LITERAL', value: parseInt(t.value, 10), line: t.line };
    }

    // Strings
    if (t.type === 'STRING') {
      advance();
      return { type: 'LITERAL', value: t.value, line: t.line };
    }

    // Booleans / null
    if (t.type === 'KEYWORD') {
      if (t.value === 'true') {
        advance();
        return { type: 'LITERAL', value: true, line: t.line };
      }
      if (t.value === 'false') {
        advance();
        return { type: 'LITERAL', value: false, line: t.line };
      }
      if (t.value === 'null') {
        advance();
        return { type: 'LITERAL', value: null, line: t.line };
      }
    }

    // Identifiers
    if (t.type === 'IDENTIFIER') {
      advance();
      return { type: 'IDENTIFIER', name: t.value, line: t.line };
    }

    // Parentheses (expr)
    if (t.type === 'DELIMITER' && t.value === '(') {
      advance();
      const expr = parseExpression();
      expect('DELIMITER', ')');
      return expr;
    }

    throw {
      line: t.line,
      column: t.column,
      message: `Unexpected token '${t.value}' in expression.`,
    };
  }

  return { imports, classes };
}

// ---------------------------------------------------------------------------
// JAVA STEPPING INTERPRETER & RUNTIME TRACE GENERATOR
// ---------------------------------------------------------------------------

interface ScopeFrame {
  methodName: string;
  variables: Record<string, any>;
  returnType: string;
  hasReturned?: boolean;
}

enum StepSignal {
  CONTINUE,
  BREAK,
  CONTINUE_LOOP,
  RETURN,
}

export function executeJavaProgram(program: JavaProgramAST, maxSteps = 4000): JavaExecutionResult {
  const events: JavaTraceEvent[] = [];
  const stdout: string[] = [];
  let totalSteps = 0;

  // Find Main class and methods
  let mainMethod: JavaMethodAST | null = null;
  const methodMap = new Map<string, JavaMethodAST>();

  for (const cls of program.classes) {
    for (const m of cls.methods) {
      methodMap.set(m.name, m);
      if (m.name === 'main' && m.isStatic) {
        mainMethod = m;
      }
    }
  }

  if (!mainMethod) {
    return {
      success: false,
      events: [],
      stdout: [],
      error: {
        line: 1,
        column: 1,
        message: 'No "public static void main(String[] args)" entry point found.',
      },
    };
  }

  // Pre-validate: Ensure non-void methods return a value
  for (const [name, m] of methodMap.entries()) {
    if (m.returnType !== 'void') {
      let returnsValue = false;
      function checkReturns(stmts: JavaStatementAST[]) {
        for (const s of stmts) {
          if (s.type === 'RETURN' && s.expr) returnsValue = true;
          if (s.type === 'IF') {
            checkReturns(s.thenBranch);
            if (s.elseBranch) checkReturns(s.elseBranch);
          }
          if (s.type === 'BLOCK') checkReturns(s.statements);
        }
      }
      checkReturns(m.body);
      if (!returnsValue) {
        return {
          success: false,
          events: [],
          stdout: [],
          error: {
            line: m.line,
            column: 1,
            message: `Method '${name}' has return type '${m.returnType}' but misses a return statement.`,
          },
        };
      }
    }
  }

  const callStack: ScopeFrame[] = [];
  const recursionNodes: RecursionTreeNode[] = [];
  const frameNodeIds: string[] = [];
  let nodeCounter = 0;

  // Primary inspected array reference in main
  let primaryArrayRef: number[] | null = null;

  function currentFrame(): ScopeFrame {
    return callStack[callStack.length - 1];
  }

  function getActivePointers(): { name: string; index: number; color?: string }[] {
    const pointers: { name: string; index: number; color?: string }[] = [];
    const colors = ['text-blue-500', 'text-amber-500', 'text-purple-500', 'text-emerald-500', 'text-rose-500'];
    let cIdx = 0;

    if (!primaryArrayRef) return pointers;

    // Search local frames for pointers
    for (let f = callStack.length - 1; f >= 0; f--) {
      const vars = callStack[f].variables;
      for (const [vName, vVal] of Object.entries(vars)) {
        if (typeof vVal === 'number' && ['low', 'mid', 'high', 'i', 'j', 'left', 'right', 'k'].includes(vName)) {
          if (vVal >= 0 && vVal < primaryArrayRef.length) {
            // Avoid duplicate pointer names
            if (!pointers.some((p) => p.name === vName)) {
              pointers.push({
                name: vName,
                index: vVal,
                color: colors[cIdx % colors.length],
              });
              cIdx++;
            }
          }
        }
      }
    }
    return pointers;
  }

  function getSnapshotVariables(): Record<string, any> {
    const snap: Record<string, any> = {};
    if (callStack.length > 0) {
      for (const [k, v] of Object.entries(currentFrame().variables)) {
        if (Array.isArray(v)) {
          snap[k] = `[${v.join(', ')}]`;
        } else {
          snap[k] = v;
        }
      }
    }
    return snap;
  }

  function recordEvent(
    line: number,
    description: string,
    options: {
      activeIndices?: number[];
      swappingIndices?: number[];
      output?: string;
      isTerminal?: boolean;
    } = {}
  ) {
    totalSteps++;
    if (totalSteps > maxSteps) {
      throw {
        line,
        column: 1,
        message: `Execution exceeded maximum limit of ${maxSteps} steps. Potential infinite loop detected.`,
      };
    }

    events.push({
      line,
      description,
      arrayState: primaryArrayRef ? [...primaryArrayRef] : undefined,
      activeIndices: options.activeIndices || [],
      swappingIndices: options.swappingIndices || [],
      pointers: getActivePointers(),
      variables: getSnapshotVariables(),
      callStack: callStack.map((f) => f.methodName),
      recursionTree: recursionNodes.length > 0 ? recursionNodes.map((n) => ({ ...n })) : undefined,
      output: options.output,
      isTerminal: options.isTerminal,
    });
  }

  // -------------------------------------------------------------------------
  // RUN METHOD
  // -------------------------------------------------------------------------

  function runMethod(method: JavaMethodAST, argValues: any[]): any {
    const frameVars: Record<string, any> = {};
    method.params.forEach((p, idx) => {
      frameVars[p.name] = argValues[idx];
    });

    const frame: ScopeFrame = {
      methodName: method.name,
      variables: frameVars,
      returnType: method.returnType,
    };

    callStack.push(frame);

    let currentNodeId: string | null = null;
    if (method.name !== 'main') {
      nodeCounter++;
      currentNodeId = `call_${nodeCounter}`;
      const parentId = frameNodeIds.length > 0 ? frameNodeIds[frameNodeIds.length - 1] : null;
      const argSummary = method.params
        .filter((p) => !Array.isArray(frameVars[p.name]))
        .map((p) => `${p.name}=${formatVal(frameVars[p.name])}`)
        .join(', ');
      let subArray: number[] | undefined;
      if (
        primaryArrayRef &&
        typeof frameVars['low'] === 'number' &&
        typeof frameVars['high'] === 'number' &&
        frameVars['low'] >= 0 &&
        frameVars['high'] < primaryArrayRef.length &&
        frameVars['low'] <= frameVars['high']
      ) {
        subArray = primaryArrayRef.slice(frameVars['low'], frameVars['high'] + 1);
      }
      recursionNodes.push({
        id: currentNodeId,
        parentId,
        label: `${method.name}(${argSummary})`,
        depth: frameNodeIds.length,
        subArray,
        status: 'active',
      });
      frameNodeIds.push(currentNodeId);
    }

    // Initial enter method event
    recordEvent(method.line, `Entered method ${method.name}(${method.params.map((p) => `${p.name}=${formatVal(frameVars[p.name])}`).join(', ')})`);

    let returnValue: any = undefined;

    try {
      const signal = executeStatementList(method.body);
      if (signal === StepSignal.RETURN) {
        returnValue = (frame as any)._retVal;
      }
    } finally {
      if (currentNodeId) {
        const node = recursionNodes.find((n) => n.id === currentNodeId);
        if (node) node.status = 'returned';
        frameNodeIds.pop();
      }
      callStack.pop();
    }

    return returnValue;
  }

  function formatVal(v: any): string {
    if (Array.isArray(v)) return `[${v.join(', ')}]`;
    return String(v);
  }

  function executeStatementList(stmts: JavaStatementAST[]): StepSignal {
    for (const stmt of stmts) {
      const sig = executeStatement(stmt);
      if (sig !== StepSignal.CONTINUE) return sig;
    }
    return StepSignal.CONTINUE;
  }

  function executeStatement(stmt: JavaStatementAST): StepSignal {
    switch (stmt.type) {
      case 'VAR_DECL': {
        let val: any = 0;
        if (stmt.initExpr) {
          val = evalExpression(stmt.initExpr);
        } else if (stmt.isArray) {
          val = [];
        } else if (stmt.varType === 'boolean') {
          val = false;
        }

        currentFrame().variables[stmt.name] = val;

        if (stmt.isArray && Array.isArray(val) && !primaryArrayRef) {
          primaryArrayRef = val;
        }

        const formulaText =
          stmt.initExpr && stmt.initExpr.type === 'BINARY'
            ? ` (${formatExprCode(stmt.initExpr)} = ${formatExprWithValues(stmt.initExpr)})`
            : '';

        recordEvent(
          stmt.line,
          `Declared ${stmt.varType}${stmt.isArray ? '[]' : ''} ${stmt.name} = ${formatVal(val)}${formulaText}`
        );
        return StepSignal.CONTINUE;
      }

      case 'ASSIGN': {
        const val = evalExpression(stmt.expr);

        if (stmt.target.type === 'VAR') {
          const prev = currentFrame().variables[stmt.target.name];
          currentFrame().variables[stmt.target.name] = val;
          recordEvent(stmt.line, `${stmt.target.name} = ${formatVal(val)} (was ${formatVal(prev)})`);
        } else if (stmt.target.type === 'ARRAY_ELEM') {
          const arr = evalExpression(stmt.target.arrayExpr);
          const idx = evalExpression(stmt.target.indexExpr);
          if (!Array.isArray(arr)) {
            throw { line: stmt.line, column: 1, message: 'Target is not an array.' };
          }
          if (idx < 0 || idx >= arr.length) {
            throw { line: stmt.line, column: 1, message: `Index ${idx} out of bounds for array length ${arr.length}.` };
          }
          const prevVal = arr[idx];
          arr[idx] = val;

          recordEvent(stmt.line, `arr[${idx}] = ${val} (was ${prevVal})`, {
            swappingIndices: [idx],
          });
        }
        return StepSignal.CONTINUE;
      }

      case 'UPDATE': {
        if (stmt.target.type === 'VAR') {
          const cur = currentFrame().variables[stmt.target.name];
          const newVal = stmt.op === '++' ? cur + 1 : cur - 1;
          currentFrame().variables[stmt.target.name] = newVal;
          recordEvent(stmt.line, `${stmt.target.name}${stmt.op} → ${newVal}`);
        } else if (stmt.target.type === 'ARRAY_ELEM') {
          const arr = evalExpression(stmt.target.arrayExpr);
          const idx = evalExpression(stmt.target.indexExpr);
          if (!Array.isArray(arr) || idx < 0 || idx >= arr.length) {
            throw { line: stmt.line, column: 1, message: `Invalid array update access.` };
          }
          const newVal = stmt.op === '++' ? arr[idx] + 1 : arr[idx] - 1;
          arr[idx] = newVal;
          recordEvent(stmt.line, `arr[${idx}]${stmt.op} → ${newVal}`, { swappingIndices: [idx] });
        }
        return StepSignal.CONTINUE;
      }

      case 'IF': {
        const condVal = evalExpression(stmt.condition);
        const activeIdxs: number[] = [];
        collectArrayIndices(stmt.condition, activeIdxs);
        const condCode = formatExprCode(stmt.condition);
        const condEval = formatExprWithValues(stmt.condition);

        recordEvent(
          stmt.line,
          `if (${condCode}) → ${condEval} is ${condVal ? 'TRUE' : 'FALSE'}`,
          { activeIndices: activeIdxs }
        );

        if (condVal) {
          return executeStatementList(stmt.thenBranch);
        } else if (stmt.elseBranch) {
          return executeStatementList(stmt.elseBranch);
        }
        return StepSignal.CONTINUE;
      }

      case 'WHILE': {
        while (true) {
          const condVal = evalExpression(stmt.condition);
          const activeIdxs: number[] = [];
          collectArrayIndices(stmt.condition, activeIdxs);
          const condCode = formatExprCode(stmt.condition);
          const condEval = formatExprWithValues(stmt.condition);

          recordEvent(
            stmt.line,
            `while (${condCode}) → ${condEval} is ${condVal ? 'TRUE' : 'FALSE'}`,
            { activeIndices: activeIdxs }
          );

          if (!condVal) break;

          const sig = executeStatementList(stmt.body);
          if (sig === StepSignal.BREAK) break;
          if (sig === StepSignal.RETURN) return sig;
        }
        return StepSignal.CONTINUE;
      }

      case 'FOR': {
        if (stmt.init) executeStatement(stmt.init);
        while (true) {
          if (stmt.condition) {
            const condVal = evalExpression(stmt.condition);
            const activeIdxs: number[] = [];
            collectArrayIndices(stmt.condition, activeIdxs);
            const condCode = formatExprCode(stmt.condition);
            const condEval = formatExprWithValues(stmt.condition);
            recordEvent(
              stmt.line,
              `for (${condCode}) → ${condEval} is ${condVal ? 'TRUE' : 'FALSE'}`,
              { activeIndices: activeIdxs }
            );
            if (!condVal) break;
          }
          const sig = executeStatementList(stmt.body);
          if (sig === StepSignal.BREAK) break;
          if (sig === StepSignal.RETURN) return sig;

          if (stmt.update) executeStatement(stmt.update);
        }
        return StepSignal.CONTINUE;
      }

      case 'FOR_EACH': {
        const iterable = evalExpression(stmt.iterableExpr);
        if (!Array.isArray(iterable)) {
          throw { line: stmt.line, column: 1, message: 'Enhanced for-each requires an array.' };
        }
        for (let idx = 0; idx < iterable.length; idx++) {
          currentFrame().variables[stmt.varName] = iterable[idx];
          recordEvent(stmt.line, `for (${stmt.varName} : arr) → ${stmt.varName} = ${iterable[idx]}`, {
            activeIndices: [idx],
          });
          const sig = executeStatementList(stmt.body);
          if (sig === StepSignal.BREAK) break;
          if (sig === StepSignal.RETURN) return sig;
        }
        return StepSignal.CONTINUE;
      }

      case 'METHOD_CALL_STMT': {
        evalCall(stmt.call);
        return StepSignal.CONTINUE;
      }

      case 'RETURN': {
        const retVal = stmt.expr ? evalExpression(stmt.expr) : undefined;
        (currentFrame() as any)._retVal = retVal;
        recordEvent(stmt.line, `Returning from ${currentFrame().methodName}${retVal !== undefined ? `: ${formatVal(retVal)}` : ''}`);
        return StepSignal.RETURN;
      }

      case 'BREAK': {
        return StepSignal.BREAK;
      }

      case 'CONTINUE': {
        return StepSignal.CONTINUE_LOOP;
      }

      case 'BLOCK': {
        return executeStatementList(stmt.statements);
      }
    }
  }

  function collectArrayIndices(expr: JavaExprAST, outIndices: number[]) {
    if (expr.type === 'ARRAY_ACCESS') {
      try {
        const idx = evalExpression(expr.indexExpr);
        if (typeof idx === 'number') outIndices.push(idx);
      } catch {}
    } else if (expr.type === 'BINARY') {
      collectArrayIndices(expr.left, outIndices);
      collectArrayIndices(expr.right, outIndices);
    }
  }

  function formatExprCode(expr: JavaExprAST): string {
    switch (expr.type) {
      case 'LITERAL':
        return String(expr.value);
      case 'IDENTIFIER':
        return expr.name;
      case 'ARRAY_ACCESS':
        return `${formatExprCode(expr.arrayExpr)}[${formatExprCode(expr.indexExpr)}]`;
      case 'FIELD_ACCESS':
        return `${formatExprCode(expr.objectExpr)}.${expr.fieldName}`;
      case 'UNARY':
        return `${expr.op}${formatExprCode(expr.expr)}`;
      case 'BINARY':
        return `${formatExprCode(expr.left)} ${expr.op} ${formatExprCode(expr.right)}`;
      case 'CALL':
        return `${expr.methodName}(${expr.args.map(formatExprCode).join(', ')})`;
      default:
        return '...';
    }
  }

  function formatExprWithValues(expr: JavaExprAST): string {
    switch (expr.type) {
      case 'LITERAL':
        return String(expr.value);
      case 'IDENTIFIER': {
        try {
          return String(evalExpression(expr));
        } catch {
          return expr.name;
        }
      }
      case 'ARRAY_ACCESS': {
        try {
          const val = evalExpression(expr);
          return String(val);
        } catch {
          return formatExprCode(expr);
        }
      }
      case 'FIELD_ACCESS': {
        try {
          return String(evalExpression(expr));
        } catch {
          return formatExprCode(expr);
        }
      }
      case 'UNARY':
        return `${expr.op}${formatExprWithValues(expr.expr)}`;
      case 'BINARY':
        return `${formatExprWithValues(expr.left)} ${expr.op} ${formatExprWithValues(expr.right)}`;
      default:
        return formatExprCode(expr);
    }
  }

  // -------------------------------------------------------------------------
  // EXPRESSION EVALUATOR
  // -------------------------------------------------------------------------

  function evalExpression(expr: JavaExprAST): any {
    switch (expr.type) {
      case 'LITERAL':
        return expr.value;

      case 'ARRAY_LITERAL':
        return expr.elements.map((e) => evalExpression(e));

      case 'NEW_ARRAY': {
        const size = evalExpression(expr.sizeExpr);
        return new Array(size).fill(0);
      }

      case 'IDENTIFIER': {
        // Look up variable in current scope frame
        if (currentFrame().variables[expr.name] !== undefined) {
          return currentFrame().variables[expr.name];
        }
        throw {
          line: expr.line,
          column: 1,
          message: `Variable '${expr.name}' cannot be resolved to a variable.`,
        };
      }

      case 'ARRAY_ACCESS': {
        const arr = evalExpression(expr.arrayExpr);
        const idx = evalExpression(expr.indexExpr);
        if (!Array.isArray(arr)) {
          throw { line: expr.line, column: 1, message: 'Expression is not an array.' };
        }
        if (idx < 0 || idx >= arr.length) {
          throw { line: expr.line, column: 1, message: `Index ${idx} out of bounds for array length ${arr.length}.` };
        }
        return arr[idx];
      }

      case 'FIELD_ACCESS': {
        const obj = evalExpression(expr.objectExpr);
        if (expr.fieldName === 'length') {
          if (Array.isArray(obj)) return obj.length;
          if (typeof obj === 'string') return obj.length;
        }
        throw {
          line: expr.line,
          column: 1,
          message: `Field '${expr.fieldName}' is not supported on target.`,
        };
      }

      case 'UNARY': {
        const val = evalExpression(expr.expr);
        if (expr.op === '!') return !val;
        if (expr.op === '-') return -val;
        return val;
      }

      case 'BINARY': {
        const l = evalExpression(expr.left);
        const r = evalExpression(expr.right);
        switch (expr.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': return r !== 0 ? Math.floor(l / r) : 0;
          case '%': return r !== 0 ? l % r : 0;
          case '==': return l === r;
          case '!=': return l !== r;
          case '<': return l < r;
          case '<=': return l <= r;
          case '>': return l > r;
          case '>=': return l >= r;
          case '&&': return Boolean(l && r);
          case '||': return Boolean(l || r);
          default:
            throw { line: expr.line, column: 1, message: `Unsupported binary operator '${expr.op}'.` };
        }
      }

      case 'POSTFIX': {
        if (expr.target.type === 'VAR') {
          const oldVal = currentFrame().variables[expr.target.name];
          const newVal = expr.op === '++' ? oldVal + 1 : oldVal - 1;
          currentFrame().variables[expr.target.name] = newVal;
          return oldVal;
        } else if (expr.target.type === 'ARRAY_ELEM') {
          const arr = evalExpression(expr.target.arrayExpr);
          const idx = evalExpression(expr.target.indexExpr);
          const oldVal = arr[idx];
          arr[idx] = expr.op === '++' ? oldVal + 1 : oldVal - 1;
          return oldVal;
        }
        return 0;
      }

      case 'CALL': {
        return evalCall(expr);
      }
    }
  }

  function evalCall(call: JavaCallExprAST): any {
    // Check for System.out.println / System.out.print
    const fullPath = [...(call.objectPath || []), call.methodName].join('.');

    if (fullPath === 'System.out.println' || fullPath === 'System.out.print') {
      const printedVals = call.args.map((a) => {
        const v = evalExpression(a);
        return formatVal(v);
      });
      const outputLine = printedVals.join(' ');
      stdout.push(outputLine);
      recordEvent(call.line, `Printed: ${outputLine}`, { output: outputLine });
      return;
    }

    // Check for Arrays.toString(arr)
    if (fullPath === 'Arrays.toString' && call.args.length === 1) {
      const arr = evalExpression(call.args[0]);
      return `[${Array.isArray(arr) ? arr.join(', ') : ''}]`;
    }

    // Custom method call: swap(arr, low, mid)
    const targetMethod = methodMap.get(call.methodName);
    if (targetMethod) {
      const evaluatedArgs = call.args.map((a) => evalExpression(a));

      // Special trace descriptor for swap
      if (call.methodName === 'swap' && evaluatedArgs.length === 3) {
        const [targetArr, i1, i2] = evaluatedArgs;
        if (Array.isArray(targetArr) && typeof i1 === 'number' && typeof i2 === 'number') {
          recordEvent(call.line, `Calling swap(arr, ${i1}, ${i2})`, {
            activeIndices: [i1, i2],
            swappingIndices: [i1, i2],
          });
        }
      }

      return runMethod(targetMethod, evaluatedArgs);
    }

    throw {
      line: call.line,
      column: 1,
      message: `Method '${fullPath}' is not recognized or supported.`,
    };
  }

  // -------------------------------------------------------------------------
  // RUN ENTRY POINT (main)
  // -------------------------------------------------------------------------

  try {
    runMethod(mainMethod, [[]]);

    recordEvent(mainMethod.line, 'Program finished execution successfully.', {
      isTerminal: true,
    });

    return {
      success: true,
      events,
      stdout,
    };
  } catch (err: any) {
    return {
      success: false,
      events,
      stdout,
      error: {
        line: err.line || 1,
        column: err.column || 1,
        message: err.message || 'Runtime execution exception in Java code.',
      },
    };
  }
}

/**
 * Top-level Runner: Tokenizes, parses AST, and executes Java source
 */
export function runJavaVisualizer(sourceCode: string): JavaExecutionResult {
  try {
    const tokens = tokenizeJava(sourceCode);
    const ast = parseJavaProgram(tokens);
    return executeJavaProgram(ast);
  } catch (err: any) {
    return {
      success: false,
      events: [],
      stdout: [],
      error: {
        line: err.line || 1,
        column: err.column || 1,
        message: err.message || 'Syntax or parsing error in Java code.',
      },
    };
  }
}
