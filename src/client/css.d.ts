declare module '*.css' {
  const css: string
  export default css
}

/** Module-loader factory `require` provided by DSH's client bundle wrapper. */
declare function require(specifier: string): unknown

