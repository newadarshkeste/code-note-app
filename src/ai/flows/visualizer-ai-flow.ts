'use server';

/**
 * @fileOverview An AI assistant flow tailored for the Java Code Visualizer in ArrayPlayground.
 * Generates valid Java code within the supported AST interpreter subset.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const VisualizerAiInputSchema = z.object({
  currentCode: z.string().describe('The current Java source code in the visualizer editor.'),
  prompt: z.string().describe('The user request, e.g. "write insertion sort".'),
});

export type VisualizerAiInput = z.infer<typeof VisualizerAiInputSchema>;

const VisualizerAiOutputSchema = z.object({
  answer: z.string().describe('A concise, helpful explanation or response to the user.'),
  javaCode: z
    .string()
    .optional()
    .describe(
      'Complete, runnable Java source code (starting with import java.util.Arrays; and public class Main) if the user asked to write, modify, or fix code. Omit if the user only asked a question.'
    ),
});

export type VisualizerAiOutput = z.infer<typeof VisualizerAiOutputSchema>;

export async function visualizerAiHelper(input: VisualizerAiInput): Promise<VisualizerAiOutput> {
  return visualizerAiFlow(input);
}

const visualizerPrompt = ai.definePrompt({
  name: 'visualizerAiPrompt',
  input: { schema: VisualizerAiInputSchema },
  output: { schema: VisualizerAiOutputSchema },
  prompt: `You are an expert Java programming assistant embedded in the CodeNote Java Array Visualizer.

CRITICAL RULES FOR GENERATED JAVA CODE:
If the user asks you to write, generate, modify, or fix an algorithm (such as "write insertion sort", "write bubble sort", "fix this", etc.), you MUST output complete, runnable Java code in the \`javaCode\` field that strictly obeys the visualizer's supported Java subset:
1. Always include \`public class Main\` with \`public static void main(String[] args)\`.
2. You may include \`import java.util.Arrays;\` at the top and \`System.out.println(Arrays.toString(arr));\` at the end.
3. Declare the input array in \`main\` using an array initializer, e.g.: \`int[] arr = {45, 12, 89, 34, 7, 23};\`
4. Supported types: \`int\`, \`int[]\`, \`boolean\`. Do NOT use \`double\`, \`float\`, \`ArrayList\`, \`List\`, \`Scanner\`, \`StringBuilder\`, or generics.
5. Supported control flow: \`for (int i = 0; i < n; i++)\`, \`while (cond)\`, \`if (...) { ... } else if (...) { ... } else { ... }\`, \`break;\`, \`continue;\`, \`return;\`.
6. Do NOT use enhanced for-each loops (\`for (int x : arr)\`), ternary operators (\`? :\`), compound assignments (\`+=\`, \`-=\`), or \`Math.*\` methods. Use \`i = i + 1;\` or \`i++;\` instead of \`i += 1;\`.
7. You may define \`public static void swap(int[] arr, int i, int j)\` or swap using a \`int temp = arr[i];\` variable.
8. Keep the array size small (5-8 elements) so the step-by-step visualization is clear and easy to follow.

If the user is only asking a question (e.g., "explain how this works"), leave \`javaCode\` undefined and answer concisely in \`answer\`.

User Request:
"{{{prompt}}}"

Current Java Code in Editor:
\`\`\`java
{{{currentCode}}}
\`\`\`
`,
});

const visualizerAiFlow = ai.defineFlow(
  {
    name: 'visualizerAiFlow',
    inputSchema: VisualizerAiInputSchema,
    outputSchema: VisualizerAiOutputSchema,
  },
  async (input) => {
    const fallbackModels = ['googleai/gemini-3.8-flash', 'googleai/gemini-2.0-flash'];
    let lastError: any;

    for (const model of fallbackModels) {
      try {
        const { output } = await visualizerPrompt(input, { model });
        if (output) return output;
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');
        // Retry next model on 503 / 429 / 404
        if (msg.includes('503') || msg.includes('429') || msg.includes('404')) {
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error('AI service is temporarily unavailable.');
  }
);
