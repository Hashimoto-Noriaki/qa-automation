// ルールは lint/eslint.base.mjs（リポジトリのルート）に共通で置く。ここではプラグインを渡すだけ。crawler: true でクローラーの作りに合わないルールを外す（理由は lint/eslint.base.mjs）
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';
import prettier from 'eslint-config-prettier';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import base from '../../lint/eslint.base.mjs';

export default base({
  js,
  tseslint,
  playwright,
  prettier,
  comments,
  tsconfigRootDir: import.meta.dirname,
  crawler: true,
});
