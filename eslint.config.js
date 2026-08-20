import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * A fronteira do nucleo e a regra mais valiosa deste repositorio.
 *
 * `src/core/**` e a simulacao pura: ela precisa rodar no Node, sob o Vitest, sem
 * DOM e sem engine de render. E o que garante que o calculo offline use exatamente
 * o mesmo codigo do online -- o bug mais comum do genero e justamente esses dois
 * caminhos divergirem.
 *
 * Se um import de render, de plataforma ou de DOM entrar aqui, essa garantia morre
 * silenciosamente. Por isso falha o lint, e nao apenas a revisao.
 */
const NUCLEO_PROIBIDO = {
  patterns: [
    {
      group: ['pixi.js', 'pixi.js/*', '@pixi/*'],
      message:
        'src/core precisa rodar sem render. Mova isto para src/render e passe o dado pronto.',
    },
    {
      group: ['@capacitor/*', '@capacitor-community/*', '@capawesome/*'],
      message:
        'src/core precisa rodar sem plataforma. Use um servico de src/app/services atras de uma interface.',
    },
    {
      group: ['../app/*', '../../app/*', '../../../app/*', '@app/*'],
      message: 'O nucleo nao conhece a camada de aplicacao. A dependencia so aponta para dentro.',
    },
    {
      group: ['../render/*', '../../render/*', '../ui/*', '../../ui/*'],
      message: 'O nucleo nao conhece render nem interface.',
    },
  ],
};

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'android/**', 'ios/**'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      eqeqeq: ['error', 'always'],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },

  {
    // Os scripts de inspeção rodam no Node e avaliam código dentro do
    // navegador, então enxergam os dois conjuntos de globais.
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        fetch: 'readonly',
        document: 'readonly',
        window: 'readonly',
        localStorage: 'readonly',
        getComputedStyle: 'readonly',
        Buffer: 'readonly',
      },
    },
    rules: { 'no-console': 'off' },
  },

  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', NUCLEO_PROIBIDO],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/core roda no Node. Sem DOM.' },
        { name: 'document', message: 'src/core roda no Node. Sem DOM.' },
        { name: 'localStorage', message: 'Use o servico Storage de src/app/services.' },
        { name: 'navigator', message: 'src/core roda no Node. Sem DOM.' },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'A simulacao precisa ser deterministica. Use o PRNG semeado de core/sim/rng.ts.',
        },
        {
          object: 'Date',
          property: 'now',
          message:
            'O tempo entra pelo servico Clock. Date.now direto quebra os testes e a defesa contra relogio adulterado.',
        },
      ],
    },
  },
);
