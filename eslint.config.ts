import js from '@eslint/js'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import prettier from 'eslint-config-prettier'
import vue from 'eslint-plugin-vue'

export default defineConfigWithVueTs(
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  vue.configs['flat/recommended'],
  vueTsConfigs.strictTypeChecked,
  {
    // shadcn-vue が生成したコードは、更新時に差分を比べやすいように元のまま保つ
    files: ['src/components/ui/**'],
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/no-template-shadow': 'off',
      'vue/require-default-prop': 'off',
    },
  },
  prettier,
)
