export interface SimulationStep {
  array: number[];
  comparingIndices: number[];
  swappingIndices: number[];
  sortedIndices: number[];
  pointers: { name: string; index: number; color?: string }[];
  description: string;
  codeLine: number;
}

export interface ParseResult {
  success: boolean;
  error?: string;
  errorLine?: number;
  steps: SimulationStep[];
}

export type ASTStatement =
  | { type: 'ASSIGN'; target: { type: 'VAR' | 'ARRAY_ELEM'; name: string; indexExpr?: ASTExpr }; value: ASTExpr; line: number }
  | { type: 'SWAP'; idx1: ASTExpr; idx2: ASTExpr; line: number }
  | { type: 'COMPARE'; idx1: ASTExpr; idx2: ASTExpr; line: number }
  | { type: 'MARK_SORTED'; indexExpr: ASTExpr; line: number }
  | { type: 'IF'; condition: ASTCondition; body: ASTStatement[]; elseBody?: ASTStatement[]; line: number }
  | { type: 'FOR'; varName: string; from: ASTExpr; to: ASTExpr; step?: number; body: ASTStatement[]; line: number }
  | { type: 'WHILE'; condition: ASTCondition; body: ASTStatement[]; line: number }
  | { type: 'BREAK'; line: number }
  | { type: 'RETURN'; valueExpr?: ASTExpr; line: number };

export type ASTExpr =
  | { type: 'NUM'; val: number }
  | { type: 'VAR'; name: string }
  | { type: 'ARRAY_ACCESS'; indexExpr: ASTExpr }
  | { type: 'BINOP'; op: '+' | '-' | '*' | '/' | '%'; left: ASTExpr; right: ASTExpr }
  | { type: 'CALL'; func: 'floor' | 'ceil' | 'min' | 'max'; args: ASTExpr[] };

export type ASTCondition = {
  op: '==' | '!=' | '<' | '<=' | '>' | '>=';
  left: ASTExpr;
  right: ASTExpr;
};

// Tokenizer & Parser
export function parseAndRunCustomAlgorithm(
  code: string,
  initialArray: number[],
  envVariables: Record<string, number> = {}
): ParseResult {
  const lines = code.split('\n');
  const trace: SimulationStep[] = [];
  const currentArray = [...initialArray];
  const sortedSet = new Set<number>();

  // Tokenize & Parse AST
  try {
    const statements = parseProgram(lines);

    // Initial starting state
    trace.push({
      array: [...currentArray],
      comparingIndices: [],
      swappingIndices: [],
      sortedIndices: [],
      pointers: [],
      description: 'Starting execution of custom algorithm.',
      codeLine: 1,
    });

    const context: ExecutionContext = {
      variables: {
        n: currentArray.length,
        ...envVariables,
      },
      array: currentArray,
      sortedIndices: sortedSet,
      trace,
      stepCount: 0,
      maxSteps: 2500, // Safe iteration limit
    };

    executeBlock(statements, context);

    if (trace.length === 1) {
      trace.push({
        array: [...currentArray],
        comparingIndices: [],
        swappingIndices: [],
        sortedIndices: Array.from(sortedSet),
        pointers: [],
        description: 'Algorithm completed.',
        codeLine: lines.length,
      });
    }

    return {
      success: true,
      steps: trace,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Execution error in custom pseudocode.',
      errorLine: err.line || 1,
      steps: trace,
    };
  }
}

interface ExecutionContext {
  variables: Record<string, number>;
  array: number[];
  sortedIndices: Set<number>;
  trace: SimulationStep[];
  stepCount: number;
  maxSteps: number;
}

// ---------------------------------------------------------------------------
// PARSER IMPLEMENTATION (Supports Indentation or standard pseudocode)
// ---------------------------------------------------------------------------

function parseProgram(lines: string[]): ASTStatement[] {
  let lineIdx = 0;

  function getIndent(str: string): number {
    const match = str.match(/^(\s*)/);
    return match ? match[1].length : 0;
  }

  function parseBlock(currentIndent: number): ASTStatement[] {
    const block: ASTStatement[] = [];

    while (lineIdx < lines.length) {
      const rawLine = lines[lineIdx];
      const trimmed = rawLine.trim();

      // Skip blank lines or comments
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) {
        lineIdx++;
        continue;
      }

      const indent = getIndent(rawLine);
      if (indent < currentIndent) {
        break;
      }

      const lineNum = lineIdx + 1;

      // FOR loop: for i = 0 to n-1:
      const forMatch = trimmed.match(/^for\s+([a-zA-Z_]\w*)\s*=\s*(.+?)\s+to\s+(.+?)(?::)?$/i);
      if (forMatch) {
        const varName = forMatch[1];
        const fromExpr = parseExpression(forMatch[2], lineNum);
        const toExpr = parseExpression(forMatch[3], lineNum);
        lineIdx++;
        const nextIndent = lineIdx < lines.length ? getIndent(lines[lineIdx]) : currentIndent + 2;
        const body = parseBlock(Math.max(currentIndent + 1, nextIndent));
        block.push({
          type: 'FOR',
          varName,
          from: fromExpr,
          to: toExpr,
          body,
          line: lineNum,
        });
        continue;
      }

      // WHILE loop: while left <= right:
      const whileMatch = trimmed.match(/^while\s+(.+?)(?::)?$/i);
      if (whileMatch) {
        const condition = parseCondition(whileMatch[1], lineNum);
        lineIdx++;
        const nextIndent = lineIdx < lines.length ? getIndent(lines[lineIdx]) : currentIndent + 2;
        const body = parseBlock(Math.max(currentIndent + 1, nextIndent));
        block.push({
          type: 'WHILE',
          condition,
          body,
          line: lineNum,
        });
        continue;
      }

      // IF statement: if arr[j] > arr[j+1]:
      const ifMatch = trimmed.match(/^if\s+(.+?)(?::)?$/i);
      if (ifMatch) {
        const condition = parseCondition(ifMatch[1], lineNum);
        lineIdx++;
        const nextIndent = lineIdx < lines.length ? getIndent(lines[lineIdx]) : currentIndent + 2;
        const body = parseBlock(Math.max(currentIndent + 1, nextIndent));

        // Check for else
        let elseBody: ASTStatement[] | undefined;
        if (lineIdx < lines.length && lines[lineIdx].trim().startsWith('else')) {
          lineIdx++;
          const elseIndent = lineIdx < lines.length ? getIndent(lines[lineIdx]) : currentIndent + 2;
          elseBody = parseBlock(Math.max(currentIndent + 1, elseIndent));
        }

        block.push({
          type: 'IF',
          condition,
          body,
          elseBody,
          line: lineNum,
        });
        continue;
      }

      // SWAP: swap(arr[j], arr[j+1]) or swap arr[i], arr[j]
      const swapMatch = trimmed.match(/^swap(?:\s+|\()(?:arr\[(.+?)\])\s*,\s*(?:arr\[(.+?)\])\)?$/i);
      if (swapMatch) {
        const idx1 = parseExpression(swapMatch[1], lineNum);
        const idx2 = parseExpression(swapMatch[2], lineNum);
        block.push({ type: 'SWAP', idx1, idx2, line: lineNum });
        lineIdx++;
        continue;
      }

      // COMPARE: compare(arr[j], arr[j+1])
      const compareMatch = trimmed.match(/^compare(?:\s+|\()(?:arr\[(.+?)\])\s*,\s*(?:arr\[(.+?)\])\)?$/i);
      if (compareMatch) {
        const idx1 = parseExpression(compareMatch[1], lineNum);
        const idx2 = parseExpression(compareMatch[2], lineNum);
        block.push({ type: 'COMPARE', idx1, idx2, line: lineNum });
        lineIdx++;
        continue;
      }

      // MARK_SORTED: mark_sorted(i) or mark arr[i] as sorted
      const markMatch = trimmed.match(/^(?:mark_sorted\((.+?)\)|mark\s+(?:arr\[)?(.+?)(?:\])?\s+as\s+sorted)$/i);
      if (markMatch) {
        const expr = parseExpression(markMatch[1] || markMatch[2], lineNum);
        block.push({ type: 'MARK_SORTED', indexExpr: expr, line: lineNum });
        lineIdx++;
        continue;
      }

      // BREAK
      if (trimmed === 'break') {
        block.push({ type: 'BREAK', line: lineNum });
        lineIdx++;
        continue;
      }

      // RETURN
      if (trimmed.startsWith('return')) {
        const exprStr = trimmed.replace(/^return\s*/i, '').trim();
        const valueExpr = exprStr ? parseExpression(exprStr, lineNum) : undefined;
        block.push({ type: 'RETURN', valueExpr, line: lineNum });
        lineIdx++;
        continue;
      }

      // ASSIGNMENT: arr[i] = val OR x = y + 1
      const arrAssignMatch = trimmed.match(/^arr\[(.+?)\]\s*=\s*(.+)$/i);
      if (arrAssignMatch) {
        const indexExpr = parseExpression(arrAssignMatch[1], lineNum);
        const valExpr = parseExpression(arrAssignMatch[2], lineNum);
        block.push({
          type: 'ASSIGN',
          target: { type: 'ARRAY_ELEM', name: 'arr', indexExpr },
          value: valExpr,
          line: lineNum,
        });
        lineIdx++;
        continue;
      }

      const varAssignMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
      if (varAssignMatch) {
        const varName = varAssignMatch[1];
        const valExpr = parseExpression(varAssignMatch[2], lineNum);
        block.push({
          type: 'ASSIGN',
          target: { type: 'VAR', name: varName },
          value: valExpr,
          line: lineNum,
        });
        lineIdx++;
        continue;
      }

      throw { message: `Unsupported syntax or unrecognized statement: "${trimmed}"`, line: lineNum };
    }

    return block;
  }

  return parseBlock(0);
}

// ---------------------------------------------------------------------------
// EXPRESSION & CONDITION PARSER
// ---------------------------------------------------------------------------

function parseCondition(str: string, line: number): ASTCondition {
  const clean = str.trim().replace(/^if\s+/i, '').replace(/:$/, '').trim();
  const ops: ('==' | '!=' | '<=' | '>=' | '<' | '>')[] = ['==', '!=', '<=', '>=', '<', '>'];

  for (const op of ops) {
    const idx = clean.indexOf(op);
    if (idx !== -1) {
      const leftStr = clean.slice(0, idx).trim();
      const rightStr = clean.slice(idx + op.length).trim();
      return {
        op,
        left: parseExpression(leftStr, line),
        right: parseExpression(rightStr, line),
      };
    }
  }

  throw { message: `Invalid comparison condition: "${clean}". Expected operator ==, !=, <, <=, >, or >=.`, line };
}

function parseExpression(exprStr: string, line: number): ASTExpr {
  let str = exprStr.trim();

  // Strip outer parenthesis if fully wrapped
  if (str.startsWith('(') && str.endsWith(')')) {
    let depth = 0;
    let canStrip = true;
    for (let i = 0; i < str.length - 1; i++) {
      if (str[i] === '(') depth++;
      else if (str[i] === ')') depth--;
      if (depth === 0) {
        canStrip = false;
        break;
      }
    }
    if (canStrip) {
      str = str.slice(1, -1).trim();
    }
  }

  // Check for floor / ceil / min / max
  const callMatch = str.match(/^(floor|ceil|min|max)\((.+)\)$/i);
  if (callMatch) {
    const func = callMatch[1].toLowerCase() as 'floor' | 'ceil' | 'min' | 'max';
    const argsStr = callMatch[2];
    const args = argsStr.split(',').map((a) => parseExpression(a.trim(), line));
    return { type: 'CALL', func, args };
  }

  // Binary operators (+, -, *, /, %) with operator precedence
  for (const op of ['+', '-', '*', '/', '%'] as const) {
    let depth = 0;
    let bracketDepth = 0;
    for (let i = str.length - 1; i >= 0; i--) {
      const char = str[i];
      if (char === ')') depth++;
      else if (char === '(') depth--;
      else if (char === ']') bracketDepth++;
      else if (char === '[') bracketDepth--;
      else if (depth === 0 && bracketDepth === 0 && char === op) {
        if (i === 0 && op === '-') continue; // negative number prefix
        const leftPart = str.slice(0, i).trim();
        const rightPart = str.slice(i + 1).trim();
        if (leftPart && rightPart) {
          return {
            type: 'BINOP',
            op,
            left: parseExpression(leftPart, line),
            right: parseExpression(rightPart, line),
          };
        }
      }
    }
  }

  // Array access: arr[idx]
  const arrMatch = str.match(/^arr\[(.+)\]$/i);
  if (arrMatch) {
    return {
      type: 'ARRAY_ACCESS',
      indexExpr: parseExpression(arrMatch[1], line),
    };
  }

  // Pure Number
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    return { type: 'NUM', val: parseFloat(str) };
  }

  // Identifier / Variable
  if (/^[a-zA-Z_]\w*$/.test(str)) {
    return { type: 'VAR', name: str };
  }

  throw { message: `Cannot parse expression "${str}"`, line };
}

// ---------------------------------------------------------------------------
// AST EVALUATION & SIMULATION STEP GENERATOR
// ---------------------------------------------------------------------------

function evalExpr(expr: ASTExpr, ctx: ExecutionContext, line: number): number {
  switch (expr.type) {
    case 'NUM':
      return expr.val;
    case 'VAR': {
      if (ctx.variables[expr.name] === undefined) {
        throw { message: `Variable "${expr.name}" is not defined.`, line };
      }
      return ctx.variables[expr.name];
    }
    case 'ARRAY_ACCESS': {
      const idx = Math.floor(evalExpr(expr.indexExpr, ctx, line));
      if (idx < 0 || idx >= ctx.array.length) {
        throw { message: `Array index out of bounds: index ${idx} for array of length ${ctx.array.length}.`, line };
      }
      return ctx.array[idx];
    }
    case 'BINOP': {
      const l = evalExpr(expr.left, ctx, line);
      const r = evalExpr(expr.right, ctx, line);
      switch (expr.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return r !== 0 ? l / r : 0;
        case '%': return r !== 0 ? l % r : 0;
      }
      break;
    }
    case 'CALL': {
      const evaluatedArgs = expr.args.map((a) => evalExpr(a, ctx, line));
      if (expr.func === 'floor') return Math.floor(evaluatedArgs[0] || 0);
      if (expr.func === 'ceil') return Math.ceil(evaluatedArgs[0] || 0);
      if (expr.func === 'min') return Math.min(...evaluatedArgs);
      if (expr.func === 'max') return Math.max(...evaluatedArgs);
      return 0;
    }
  }
}

function evalCondition(cond: ASTCondition, ctx: ExecutionContext, line: number): boolean {
  const l = evalExpr(cond.left, ctx, line);
  const r = evalExpr(cond.right, ctx, line);
  switch (cond.op) {
    case '==': return l === r;
    case '!=': return l !== r;
    case '<': return l < r;
    case '<=': return l <= r;
    case '>': return l > r;
    case '>=': return l >= r;
  }
}

function getActivePointers(ctx: ExecutionContext): { name: string; index: number; color?: string }[] {
  const pointers: { name: string; index: number; color?: string }[] = [];
  const palette = ['text-amber-500', 'text-blue-500', 'text-purple-500', 'text-rose-500', 'text-emerald-500'];
  let colorIdx = 0;

  for (const [varName, val] of Object.entries(ctx.variables)) {
    if (['i', 'j', 'left', 'right', 'mid', 'target', 'min_idx', 'key'].includes(varName) && typeof val === 'number') {
      const idx = Math.floor(val);
      if (idx >= 0 && idx < ctx.array.length) {
        pointers.push({
          name: varName,
          index: idx,
          color: palette[colorIdx % palette.length],
        });
        colorIdx++;
      }
    }
  }
  return pointers;
}

enum ControlSignal {
  CONTINUE,
  BREAK,
  RETURN,
}

function executeBlock(statements: ASTStatement[], ctx: ExecutionContext): ControlSignal {
  for (const stmt of statements) {
    ctx.stepCount++;
    if (ctx.stepCount > ctx.maxSteps) {
      throw { message: `Execution exceeded maximum safety limit (${ctx.maxSteps} steps). Possible infinite loop in custom code.`, line: stmt.line };
    }

    switch (stmt.type) {
      case 'ASSIGN': {
        const val = evalExpr(stmt.value, ctx, stmt.line);
        if (stmt.target.type === 'VAR') {
          ctx.variables[stmt.target.name] = val;
        } else if (stmt.target.type === 'ARRAY_ELEM' && stmt.target.indexExpr) {
          const idx = Math.floor(evalExpr(stmt.target.indexExpr, ctx, stmt.line));
          if (idx < 0 || idx >= ctx.array.length) {
            throw { message: `Cannot write to out of bounds index arr[${idx}].`, line: stmt.line };
          }
          const prevVal = ctx.array[idx];
          ctx.array[idx] = val;
          ctx.trace.push({
            array: [...ctx.array],
            comparingIndices: [],
            swappingIndices: [idx],
            sortedIndices: Array.from(ctx.sortedIndices),
            pointers: getActivePointers(ctx),
            description: `arr[${idx}] updated from ${prevVal} to ${val}.`,
            codeLine: stmt.line,
          });
        }
        break;
      }

      case 'COMPARE': {
        const i1 = Math.floor(evalExpr(stmt.idx1, ctx, stmt.line));
        const i2 = Math.floor(evalExpr(stmt.idx2, ctx, stmt.line));
        if (i1 >= 0 && i1 < ctx.array.length && i2 >= 0 && i2 < ctx.array.length) {
          ctx.trace.push({
            array: [...ctx.array],
            comparingIndices: [i1, i2],
            swappingIndices: [],
            sortedIndices: Array.from(ctx.sortedIndices),
            pointers: getActivePointers(ctx),
            description: `Comparing arr[${i1}] (${ctx.array[i1]}) and arr[${i2}] (${ctx.array[i2]}).`,
            codeLine: stmt.line,
          });
        }
        break;
      }

      case 'SWAP': {
        const i1 = Math.floor(evalExpr(stmt.idx1, ctx, stmt.line));
        const i2 = Math.floor(evalExpr(stmt.idx2, ctx, stmt.line));
        if (i1 < 0 || i1 >= ctx.array.length || i2 < 0 || i2 >= ctx.array.length) {
          throw { message: `Swap indices out of bounds: [${i1}, ${i2}].`, line: stmt.line };
        }
        const temp = ctx.array[i1];
        ctx.array[i1] = ctx.array[i2];
        ctx.array[i2] = temp;

        ctx.trace.push({
          array: [...ctx.array],
          comparingIndices: [],
          swappingIndices: [i1, i2],
          sortedIndices: Array.from(ctx.sortedIndices),
          pointers: getActivePointers(ctx),
          description: `Swapped arr[${i1}] (${ctx.array[i2]}) and arr[${i2}] (${ctx.array[i1]}).`,
          codeLine: stmt.line,
        });
        break;
      }

      case 'MARK_SORTED': {
        const idx = Math.floor(evalExpr(stmt.indexExpr, ctx, stmt.line));
        if (idx >= 0 && idx < ctx.array.length) {
          ctx.sortedIndices.add(idx);
          ctx.trace.push({
            array: [...ctx.array],
            comparingIndices: [],
            swappingIndices: [],
            sortedIndices: Array.from(ctx.sortedIndices),
            pointers: getActivePointers(ctx),
            description: `Element at index ${idx} marked as sorted.`,
            codeLine: stmt.line,
          });
        }
        break;
      }

      case 'IF': {
        // If condition involves array accesses, capture comparison visualization
        const condPassed = evalCondition(stmt.condition, ctx, stmt.line);
        if (stmt.condition.left.type === 'ARRAY_ACCESS' || stmt.condition.right.type === 'ARRAY_ACCESS') {
          const cmpIndices: number[] = [];
          if (stmt.condition.left.type === 'ARRAY_ACCESS') {
            cmpIndices.push(Math.floor(evalExpr(stmt.condition.left.indexExpr, ctx, stmt.line)));
          }
          if (stmt.condition.right.type === 'ARRAY_ACCESS') {
            cmpIndices.push(Math.floor(evalExpr(stmt.condition.right.indexExpr, ctx, stmt.line)));
          }
          ctx.trace.push({
            array: [...ctx.array],
            comparingIndices: cmpIndices,
            swappingIndices: [],
            sortedIndices: Array.from(ctx.sortedIndices),
            pointers: getActivePointers(ctx),
            description: `Checked condition (${condPassed ? 'TRUE' : 'FALSE'}).`,
            codeLine: stmt.line,
          });
        }

        if (condPassed) {
          const res = executeBlock(stmt.body, ctx);
          if (res !== ControlSignal.CONTINUE) return res;
        } else if (stmt.elseBody) {
          const res = executeBlock(stmt.elseBody, ctx);
          if (res !== ControlSignal.CONTINUE) return res;
        }
        break;
      }

      case 'FOR': {
        const startVal = Math.floor(evalExpr(stmt.from, ctx, stmt.line));
        const endVal = Math.floor(evalExpr(stmt.to, ctx, stmt.line));
        
        // If startVal > endVal for a standard ascending loop, loop does not execute
        if (startVal <= endVal) {
          for (let v = startVal; v <= endVal; v++) {
            ctx.variables[stmt.varName] = v;
            const res = executeBlock(stmt.body, ctx);
            if (res === ControlSignal.BREAK) break;
            if (res === ControlSignal.RETURN) return res;
          }
        }
        break;
      }

      case 'WHILE': {
        while (evalCondition(stmt.condition, ctx, stmt.line)) {
          ctx.stepCount++;
          if (ctx.stepCount > ctx.maxSteps) {
            throw { message: `While loop exceeded ${ctx.maxSteps} steps. Possible infinite loop.`, line: stmt.line };
          }
          const res = executeBlock(stmt.body, ctx);
          if (res === ControlSignal.BREAK) break;
          if (res === ControlSignal.RETURN) return res;
        }
        break;
      }

      case 'BREAK': {
        return ControlSignal.BREAK;
      }

      case 'RETURN': {
        const returnVal = stmt.valueExpr ? evalExpr(stmt.valueExpr, ctx, stmt.line) : undefined;
        ctx.trace.push({
          array: [...ctx.array],
          comparingIndices: [],
          swappingIndices: [],
          sortedIndices: Array.from(ctx.sortedIndices),
          pointers: getActivePointers(ctx),
          description: returnVal !== undefined ? `Algorithm returned value: ${returnVal}.` : 'Algorithm returned.',
          codeLine: stmt.line,
        });
        return ControlSignal.RETURN;
      }
    }
  }

  return ControlSignal.CONTINUE;
}
