import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import dts from 'vite-plugin-dts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Library build mode
  if (mode === 'lib') {
    return {
      plugins: [
        react(),
        dts({
          entryRoot: 'src/components/DataGrid',
          outDir: 'dist',
          tsconfigPath: './tsconfig.app.json',
        }),
      ],
      build: {
        lib: {
          entry: resolve(__dirname, 'src/components/DataGrid/index.ts'),
          name: 'OpenGrid',
          fileName: 'opengrid',
        },
        rollupOptions: {
          external: [
            'react',
            'react-dom',
            'react/jsx-runtime',
          ],
          output: {
            globals: {
              react: 'React',
              'react-dom': 'ReactDOM',
              'react/jsx-runtime': 'jsxRuntime',
            },
          },
        },
        cssCodeSplit: false,
        sourcemap: true,
      },
    }
  }

  // Development/App build mode (default)
  return {
    plugins: [react()],
  }
})
