## [0.2.69](https://github.com/moostjs/atscript/compare/v0.2.68...v0.2.69) (2026-12-31)


### Bug Fixes

* **core:** glob 15 and minimatch 11.0.25, for the notes of npm audit ([7cf698a](https://github.com/moostjs/atscript/commit/7cf698a51c526086a86e4551b6cc06fd4c0a4ca0))
## [0.2.68](https://github.com/moostjs/atscript/compare/v0.2.67...v0.2.68) (2026-12-28)


### Bug Fixes

* **unplugin:** .as modules are not taken from vitest's module cache on disk ([af130e5](https://github.com/moostjs/atscript/commit/af130e5edb02932b43152ef6dc02016dd5b0932c))
## [0.2.68](https://github.com/moostjs/atscript/compare/v0.2.67...v0.2.68) (2026-12-28)


### Bug Fixes

* **unplugin:** .as modules are not taken from vitest's module cache on disk ([af130e5](https://github.com/moostjs/atscript/commit/af130e5edb02932b43152ef6dc02016dd5b0932c))
## [0.2.67](https://github.com/moostjs/atscript/compare/v0.2.66...v0.2.67) (2026-12-27)


### Features

* [@expect](https://github.com/expect).unknownProps says what happens to unknown fields of one object ([4a364eb](https://github.com/moostjs/atscript/commit/4a364eb954faf58ce072dd3c46a9af9e3ec1aa42))
* **typescript:** CheckOnlyValidator, a validator that never changes the value ([72f2ad2](https://github.com/moostjs/atscript/commit/72f2ad2b1afe808c42913f92b6f43d445a464fb0))


### Performance Improvements

* **core:** the unknown types of an imported file are looked up once per change of it ([1fcaa3f](https://github.com/moostjs/atscript/commit/1fcaa3fa336d50811acbbbe8d7780c6a4568e852))
* **moost-validator:** the options of @ValidateWith are merged once, not for each request ([781eef8](https://github.com/moostjs/atscript/commit/781eef875fca6864e55728acd7a1ec61de032025))
* **typescript:** the text of a union or type error is made only where it is used ([03ea1bf](https://github.com/moostjs/atscript/commit/03ea1bf69f358975e348ccd575c33542171384e6))
* **typescript:** toStandardSchema with 'strip' takes the quick check for good values ([6a8b408](https://github.com/moostjs/atscript/commit/6a8b408d93bea28401df84206360e8ad32e8058b))
* **typescript:** unique items are compared without a replacer for each key ([17f161b](https://github.com/moostjs/atscript/commit/17f161ba74dec6cf5fe91c5f16007cd4cc246bd2))
## [0.2.66](https://github.com/moostjs/atscript/compare/v0.2.65...v0.2.66) (2026-12-27)


### Bug Fixes

* **typescript:** dropOptionalNulls stops where the type has no place for a value, no stack overflow ([c99a9d2](https://github.com/moostjs/atscript/commit/c99a9d29ed8b590804521ca1f82e326441fd06d9))
## [0.2.65](https://github.com/moostjs/atscript/compare/v0.2.64...v0.2.65) (2026-12-27)


### Features

* optionalNull option of buildJsonSchema, dropNullsPipe for the input of tools ([f052294](https://github.com/moostjs/atscript/commit/f052294146f6543e4a8afc53ae7467c04fbc61ab))
## [0.2.64](https://github.com/moostjs/atscript/compare/v0.2.63...v0.2.64) (2026-12-27)


### Bug Fixes

* **typescript:** [@expect](https://github.com/expect).array.uniqueItems reports a BigInt in the list instead of throwing ([d19b458](https://github.com/moostjs/atscript/commit/d19b45850e0c1fa31178216cef038bec25d21df2))


### Features

* **typescript:** toStandardSchema carries the JSON Schema of the type, for the Swagger pages of NestJS ([d8dca15](https://github.com/moostjs/atscript/commit/d8dca1565c1abbb9b6cacb2f1957b30556c40359))
* **typescript:** toStandardSchema, a Standard Schema of a type for NestJS, tRPC and TanStack Form ([5c6066d](https://github.com/moostjs/atscript/commit/5c6066da57b691eae61e34741a7805b5e8e3a3ea))
## [0.2.63](https://github.com/moostjs/atscript/compare/v0.2.62...v0.2.63) (2026-12-26)


### Features

* **typescript:** [@meta](https://github.com/meta).default is the default of the field in the JSON Schema ([fe5d1c5](https://github.com/moostjs/atscript/commit/fe5d1c5c5b690f2df018a2e7aea374aee772f0e9))
* **typescript:** the types of a table name the fields of its owner (static __owner) ([e65df96](https://github.com/moostjs/atscript/commit/e65df969e722b26611a1ac96fc59d4889caa216b))
## [0.2.62](https://github.com/moostjs/atscript/compare/v0.2.61...v0.2.62) (2026-12-26)


### Bug Fixes

* type errors in core and unplugin; an old ambient declaration no longer hides the exports of the typescript package ([2889c16](https://github.com/moostjs/atscript/commit/2889c16f272850f6a6a31c9846a7a2011b72c579))
* **typescript:** JSON Schema: a field's description does not reach other uses of its type ([db8d73a](https://github.com/moostjs/atscript/commit/db8d73a5c0445c22c1d3d5b048f1ea1080b33b2d))


### Features

* **core:** string.day, a calendar day that exists ([72d9473](https://github.com/moostjs/atscript/commit/72d9473009aea9d32c4500ddca2083fd188252cf))
* **moost-validator:** @ValidateWith, validator options for one parameter ([8e096b7](https://github.com/moostjs/atscript/commit/8e096b77dcdc79162ddf5e29e127bd20d14d13e2))
* **moost-validator:** the options of @ValidateWith are added to those of the pipe ([e88280b](https://github.com/moostjs/atscript/commit/e88280b43fc8fd52491a35f6307853bed037939e))
* **typescript:** buildJsonSchema option describe, a text of the app per type ([e9305f4](https://github.com/moostjs/atscript/commit/e9305f4a209a73b40327f656dfb98befd57e2024))
* **typescript:** JSON Schema: a line per value that [@ui](https://github.com/ui).literalLabel describes ([2144a0e](https://github.com/moostjs/atscript/commit/2144a0ef268bc7ac012eb5e48ad3e978f2924287))
## [0.2.61](https://github.com/moostjs/atscript/compare/v0.2.60...v0.2.61) (2026-12-25)


### Bug Fixes

* **core:** a warning for unknown primitives in the model of a package ([654c89f](https://github.com/moostjs/atscript/commit/654c89fef990b44af215c68620a44aeadcdb698e))
* **typescript:** a plain validator text for a never type ([c989094](https://github.com/moostjs/atscript/commit/c9890945ffcad16c2d5a96b71ffffb62777f0c0a))
* **typescript:** a type that must be exported for another file is a diagnostic with a position ([ab0f752](https://github.com/moostjs/atscript/commit/ab0f7529c73b3db74292fa57270ea4ebd565a17a))
* **typescript:** an alias of an [@emit](https://github.com/emit).jsonSchema type is not marked deprecated in the .d.ts ([462cb7d](https://github.com/moostjs/atscript/commit/462cb7dc04ec8958d3d38026ff46a2f8f2dc3b95))
* **typescript:** the text of a union error names the allowed values, or the one rule broken ([a2a4f65](https://github.com/moostjs/atscript/commit/a2a4f651405b4cb7a77cc75f728e8ada1b6ead87))
* **typescript:** the validator says 'got null' for null, not 'got object' ([7a956b7](https://github.com/moostjs/atscript/commit/7a956b7960d9a39869a941b02eca515c6b5bab46))


### Features

* **core:** a warning where a type path drops the [@meta](https://github.com/meta).required of string.required ([ac1842a](https://github.com/moostjs/atscript/commit/ac1842aefa497030f62c16e6ad6aac46c9dce073))
## [0.2.60](https://github.com/moostjs/atscript/compare/v0.2.59...v0.2.60) (2026-12-25)


### Bug Fixes

* **moost-validator:** validatorPipe leaves a parameter alone that its decorator has checked ([e9e0e4b](https://github.com/moostjs/atscript/commit/e9e0e4b3c5a9291014fb5586444de3f3904b0f05))
## [0.2.59](https://github.com/moostjs/atscript/compare/v0.2.58...v0.2.59) (2026-12-25)


### Bug Fixes

* **typescript:** asc db sync exits 1 without models, and refuses --out without --format ([83ce617](https://github.com/moostjs/atscript/commit/83ce617457aa1c4566f1340640434ad9158c4a0d))
## [0.2.58](https://github.com/moostjs/atscript/compare/v0.2.57...v0.2.58) (2026-12-24)


### Bug Fixes

* a recursive union has one definition in every schema; .as.js imports of declarations in bundlers ([8b6ad47](https://github.com/moostjs/atscript/commit/8b6ad476d650abbcc5739229d15798d4deb90f99))
* list annotations replace, regex flags are kept, tags typed, moduleExtension in .d.ts, clearer errors ([a9ea352](https://github.com/moostjs/atscript/commit/a9ea352e6f77fa40edd09d44a3a380fc8ddc4e8b))
## [0.2.57](https://github.com/moostjs/atscript/compare/v0.2.56...v0.2.57) (2026-12-24)


### Bug Fixes

* config format in asc, strict false and skipDiag build the rest, field notes after a round trip ([24f2d78](https://github.com/moostjs/atscript/commit/24f2d789256655e8c31249807c770f7b58f5aee7))
* config order as documented, served types with refs before their node, plugin contract gaps ([daf5fdf](https://github.com/moostjs/atscript/commit/daf5fdf5ed08305a1c50ad9f40f1eaa8a63aa1b0))
* **core:** circular extends is an error, a grandparent of the same name keeps its props; flatten types ([f4988cf](https://github.com/moostjs/atscript/commit/f4988cf0d7ef09f20dd21714e225bad571fd4912))
* notes of served types stay on their entry, skipDiag exits 1 for files not written ([ef605eb](https://github.com/moostjs/atscript/commit/ef605eb260fb98b102795c1d664077f12d6a0e59))
* **typescript:** a type that extends another compiles without skipLibCheck; unique items as JSON Schema has them ([faf8da5](https://github.com/moostjs/atscript/commit/faf8da5518eeff8e65649f5b359d6eb3d9d26595))
* **typescript:** unique items ignore key order, asc says when a format writes nothing ([a4373be](https://github.com/moostjs/atscript/commit/a4373be666549ddb6e2b12cec303fd624c83e69f))
## [0.2.56](https://github.com/moostjs/atscript/compare/v0.2.55...v0.2.56) (2026-12-24)
## [0.2.55](https://github.com/moostjs/atscript/compare/v0.2.54...v0.2.55) (2026-12-24)


### Bug Fixes

* **typescript:** asc db sync says which drops --safe left out ([c037c4d](https://github.com/moostjs/atscript/commit/c037c4dddedb500448527d786d0046a34b64ccd5))
* **typescript:** generated .as.d.ts files compile without skipLibCheck ([3692475](https://github.com/moostjs/atscript/commit/36924756d375931c4256d63f51eff8352669433b))
## [0.2.54](https://github.com/moostjs/atscript/compare/v0.2.53...v0.2.54) (2026-12-24)


### Bug Fixes

* **typescript:** asc db sync says how pending safe mode work is applied ([f128477](https://github.com/moostjs/atscript/commit/f128477fe73b6e99a6345666edbba991cda6a39e))
## [0.2.53](https://github.com/moostjs/atscript/compare/v0.2.52...v0.2.53) (2026-12-24)
## [0.2.52](https://github.com/moostjs/atscript/compare/v0.2.51...v0.2.52) (2026-12-24)


### Bug Fixes

* **cli:** asc db sync loads models of packages that ship only .as files and ends once it is done ([973de13](https://github.com/moostjs/atscript/commit/973de13cde7636deed3476ca54ce13ecc01a93ad))
## [0.2.51](https://github.com/moostjs/atscript/compare/v0.2.50...v0.2.51) (2026-12-23)


### Bug Fixes

* **typescript:** a type inside a Vue reactive object can be validated and derived from ([d3ddf71](https://github.com/moostjs/atscript/commit/d3ddf717b7ca68b1380eecc3420ed4629e423f4b))
## [0.2.50](https://github.com/moostjs/atscript/compare/v0.2.49...v0.2.50) (2026-12-23)


### Bug Fixes

* **unplugin:** webpack builds resolve .as imports again (Recursion in resolving) ([b4573af](https://github.com/moostjs/atscript/commit/b4573afc0c082c577ca0e6599017a2b46d221afc))


### Features

* **cli:** asc -f takes several formats, e.g. dts,js ([5eee066](https://github.com/moostjs/atscript/commit/5eee066ea64337fa88994ba51eeb0835333f1994))
## [0.2.49](https://github.com/moostjs/atscript/compare/v0.2.48...v0.2.49) (2026-12-22)
## [0.2.48](https://github.com/moostjs/atscript/compare/v0.2.47...v0.2.48) (2026-12-22)


### Bug Fixes

* **core:** onDocument after every parse, resolve gets import specifiers, unclosed blocks reported ([d6a82a8](https://github.com/moostjs/atscript/commit/d6a82a82b1006db12778219317af20da9940631d))
* **typescript:** .d.ts statics read effective annotations; static __version; reserved name errors ([01f52f2](https://github.com/moostjs/atscript/commit/01f52f2aed95f88f6a79e3d0601a1e092d3b67de))
* **typescript:** asc db sync exits 1 when stdin closes without an answer ([de49242](https://github.com/moostjs/atscript/commit/de49242e7b8a3900c277508a593d8ba634d0b03f))
* **typescript:** JSON Schema with recursive $ref and key counts; nested union errors stay small ([ef0f114](https://github.com/moostjs/atscript/commit/ef0f114c7659722b53abed1b3477b1565a83a2a6))
* **unplugin:** config plugins' load and resolve hooks serve .as files; absolute ids resolve ([035a9e0](https://github.com/moostjs/atscript/commit/035a9e0ff23e5f4f80bbf7c2df051be96f90a6ce))
* **vscode:** rename and references by declaration, edits checked first, outdated core reported ([af9fdd5](https://github.com/moostjs/atscript/commit/af9fdd540f863923b501c9f4a280658b81ec7c80))
## [0.2.47](https://github.com/moostjs/atscript/compare/v0.2.46...v0.2.47) (2026-12-15)


### Bug Fixes

* **core:** depend on rolldown ^1.5.0 instead of the exact 1.0.0-rc.4 pin; its wasm binding no longer forks the package per [@emnapi](https://github.com/emnapi) version ([f02e344](https://github.com/moostjs/atscript/commit/f02e344bedb5c40a4c3b8eec89d376b0ece61d65))
## [0.2.46](https://github.com/moostjs/atscript/compare/v0.2.45...v0.2.46) (2026-12-14)
## [0.2.45](https://github.com/moostjs/atscript/compare/v0.2.44...v0.2.45) (2026-12-14)
## [0.2.44](https://github.com/moostjs/atscript/compare/v0.2.43...v0.2.44) (2026-12-08)
## [0.2.43](https://github.com/moostjs/atscript/compare/v0.2.42...v0.2.43) (2026-12-07)
## [0.2.42](https://github.com/moostjs/atscript/compare/v0.2.41...v0.2.42) (2026-12-07)
## [0.2.41](https://github.com/moostjs/atscript/compare/v0.2.40...v0.2.41) (2026-12-07)
## [0.2.40](https://github.com/moostjs/atscript/compare/v0.2.39...v0.2.40) (2026-12-06)


### Features

* **core:** plugin diagnostics(doc) hook; a failed diagnostics run is not cached ([8598a6c](https://github.com/moostjs/atscript/commit/8598a6c56796bfaeed5e8278d23b211f2030def5))
## [0.2.39](https://github.com/moostjs/atscript/compare/v0.2.38...v0.2.39) (2026-12-06)
## [0.2.38](https://github.com/moostjs/atscript/compare/v0.2.37...v0.2.38) (2026-12-05)


### Features

* **core:** fieldAnnotations(field, { type: false }) leaves out the type and chain layer ([ed88d37](https://github.com/moostjs/atscript/commit/ed88d3776c86a6457226501bbce6f6b485ba1715))
## [0.2.37](https://github.com/moostjs/atscript/compare/v0.2.36...v0.2.37) (2026-12-05)


### Features

* **core:** AtscriptDoc.fieldAnnotations() — a field's annotations including mutating annotate blocks; LSP re-checks the documents blocks annotate ([52c32d4](https://github.com/moostjs/atscript/commit/52c32d4c6b86bec2a645128687e772ced54767b6))
## [0.2.36](https://github.com/moostjs/atscript/compare/v0.2.35...v0.2.36) (2026-12-05)
## [0.2.35](https://github.com/moostjs/atscript/compare/v0.2.34...v0.2.35) (2026-12-03)


### Features

* **typescript:** decimal and long carry an exact-numeric marker for typed aggregates ([2d71ee7](https://github.com/moostjs/atscript/commit/2d71ee7abf73444e38f537c226702dec7a67a46c))
## [0.2.34](https://github.com/moostjs/atscript/compare/v0.2.33...v0.2.34) (2026-12-03)


### Features

* **core:** export annotate X re-exports the annotated type, so importing it loads the block; re-export cycles are compile errors ([a555dad](https://github.com/moostjs/atscript/commit/a555dadd4adbc6f2e3e4b023624db15b3465d88a))
## [0.2.33](https://github.com/moostjs/atscript/compare/v0.2.32...v0.2.33) (2026-12-02)


### Features

* **core:** generated config key, uses inside generated files no longer warn about unimported annotate ([627ca3c](https://github.com/moostjs/atscript/commit/627ca3c6a67516a5fd7465ac2c1c47e455c489f7))
## [0.2.32](https://github.com/moostjs/atscript/compare/v0.2.31...v0.2.32) (2026-12-02)


### Bug Fixes

* require glob ^14.0.7 and minimatch >=11.0.8 (security advisories); bump deps ([b0b215d](https://github.com/moostjs/atscript/commit/b0b215d2c6d65ece73eacaae938f1eb53abaf8fc))
## [0.2.31](https://github.com/moostjs/atscript/compare/v0.2.30...v0.2.31) (2026-12-01)


### Features

* long primitive (int64 as exact text); exact-kind value literals are right or a compile error ([f20127c](https://github.com/moostjs/atscript/commit/f20127c5f01a8d01db6b0bc4ccf7d681de7f4b7e))
## [0.2.30](https://github.com/moostjs/atscript/compare/v0.2.29...v0.2.30) (2026-12-01)


### Features

* **typescript:** decimal is string, __navProps hold typeof targets, __write on writable views ([1be4132](https://github.com/moostjs/atscript/commit/1be413244ab8de98b060a0d6d3c5fc36ab0a4635))
## [0.2.29](https://github.com/moostjs/atscript/compare/v0.2.28...v0.2.29) (2026-11-30)


### Features

* **typescript:** propBase / isSameProp compare fields through annotate-block overrides ([bac4585](https://github.com/moostjs/atscript/commit/bac458566f6babf70931880766dc4637625d91aa))
## [0.2.28](https://github.com/moostjs/atscript/compare/v0.2.27...v0.2.28) (2026-11-30)


### Bug Fixes

* **unplugin:** watch the .as files loaded before the plugin's configureServer ran, so a backend dev server reloads them ([c9a271c](https://github.com/moostjs/atscript/commit/c9a271caefd3ab20d572c7c379fd9b547cf249eb))
## [0.2.27](https://github.com/moostjs/atscript/compare/v0.2.26...v0.2.27) (2026-11-29)


### Bug Fixes

* **unplugin:** a Vite dev server watches the .as files it loads from outside its root, so edits to them reload ([21e3d1c](https://github.com/moostjs/atscript/commit/21e3d1c1a6da22130ccbc218e47835cb42b6a31a))
## [0.2.26](https://github.com/moostjs/atscript/compare/v0.2.25...v0.2.26) (2026-11-29)
## [0.2.25](https://github.com/moostjs/atscript/compare/v0.2.24...v0.2.25) (2026-11-29)
## [0.2.24](https://github.com/moostjs/atscript/compare/v0.2.23...v0.2.24) (2026-11-28)


### Bug Fixes

* **typescript,core:** a DB entity's flatten stops at navigation properties (new flattenAnnotatedType stopAt option); __flat no longer lists the target's paths ([9590cce](https://github.com/moostjs/atscript/commit/9590ccea5387f054532fe883baed2c0ca8827c39))
## [0.2.23](https://github.com/moostjs/atscript/compare/v0.2.22...v0.2.23) (2026-11-26)


### Bug Fixes

* **core:** go-to-definition on a field-path string argument of an annotate block entry ([c68d045](https://github.com/moostjs/atscript/commit/c68d045a7b23574c729cb79a0b9d6fbd5965189e))
## [0.2.22](https://github.com/moostjs/atscript/compare/v0.2.21...v0.2.22) (2026-11-26)


### Bug Fixes

* **core:** bundled .ts config copies go into node_modules/.atscript-temp ([867d0c7](https://github.com/moostjs/atscript/commit/867d0c7f0974b03496ada02e26a1b5b55318f50b))


### Features

* **core:** db.rel.store navigation kind and the @atscript/core/nav subpath ([9842e9c](https://github.com/moostjs/atscript/commit/9842e9cbf0d73f13c7a181761813c868841a1bca))
## [0.2.21](https://github.com/moostjs/atscript/compare/v0.2.20...v0.2.21) (2026-11-26)


### Bug Fixes

* rootDir resolves against the config file in every host; editor reloads configs; one document-ID form for every host ([a0dd7d3](https://github.com/moostjs/atscript/commit/a0dd7d33654884876f74b0430fbe50d8ea183730))
## [0.2.20](https://github.com/moostjs/atscript/compare/v0.2.19...v0.2.20) (2026-11-26)
## [0.2.19](https://github.com/moostjs/atscript/compare/v0.2.18...v0.2.19) (2026-11-25)


### Features

* **core:** buildStart plugin hook; hooks get an absolute rootDir; a failing config fails the build ([0f44f6c](https://github.com/moostjs/atscript/commit/0f44f6c382728f59841cc53e4547c9f8aa71ff04))
## [0.2.18](https://github.com/moostjs/atscript/compare/v0.2.17...v0.2.18) (2026-11-25)


### Bug Fixes

* **core:** fields keep their declaring structure as owner through merges and copies ([6def064](https://github.com/moostjs/atscript/commit/6def0647545e91c4a6f7010581922aabbb729d88))
## [0.2.17](https://github.com/moostjs/atscript/compare/v0.2.16...v0.2.17) (2026-11-25)


### Bug Fixes

* **core:** accept an operator before the first member of a union or intersection ([38244a8](https://github.com/moostjs/atscript/commit/38244a87a48ae01f3a642b3c2d098b9950f1c30b))
## [0.2.16](https://github.com/moostjs/atscript/compare/v0.2.15...v0.2.16) (2026-11-25)


### Bug Fixes

* **core:** unreachable-annotate warning names other packages and gives usable advice ([04ee60b](https://github.com/moostjs/atscript/commit/04ee60b05db785ff1b0f27d2763071e6119417d1))
## [0.2.15](https://github.com/moostjs/atscript/compare/v0.2.14...v0.2.15) (2026-11-24)
## [0.2.14](https://github.com/moostjs/atscript/compare/v0.2.13...v0.2.14) (2026-11-23)


### Bug Fixes

* **typescript:** errors inside a nullable object or array are reported at their own paths ([483a776](https://github.com/moostjs/atscript/commit/483a7761678376041a5d3dda42bd608a498fda01))
## [0.2.13](https://github.com/moostjs/atscript/compare/v0.2.12...v0.2.13) (2026-11-21)
## [0.2.12](https://github.com/moostjs/atscript/compare/v0.2.11...v0.2.12) (2026-11-07)


### Bug Fixes

* **typescript:** an intersection has no strict schema under ANTHROPIC_STRICT either ([5e43eab](https://github.com/moostjs/atscript/commit/5e43eab6f2e6c354f9ad73ae83b5f32cbddd705b))
## [0.2.11](https://github.com/moostjs/atscript/compare/v0.2.10...v0.2.11) (2026-11-07)

### Dependencies

* **moost-validator, typescript:** moost ^0.7.6.

## [0.2.10](https://github.com/moostjs/atscript/compare/v0.2.9...v0.2.10) (2026-11-07)


### Features

* **typescript:** strict LLM tool schemas: `buildJsonSchema(type, { strict: OPENAI_STRICT | ANTHROPIC_STRICT })` (or a `TStrictProfile` of your own), and `dropOptionalNulls` for the model's output; `translateUserText` translates one metadata key of a compiled type with the `translateServed` rules ([6beabcb](https://github.com/moostjs/atscript/commit/6beabcb57f07d1ad37f688133e498e0c959ad643))

### ⚠ Breaking changes

* **typescript:** a non-optional `@meta.required` field that is missing, or `null` where its type does not accept `null`, fails with code `REQUIRED` (`REQUIRED_CHECKED` for booleans) and the `@meta.required` message instead of `TYPE` (or `UNION`). Whether a value passes is unchanged. Update translation catalogs and code that matched `TYPE` for these fields.

## [0.2.9](https://github.com/moostjs/atscript/compare/v0.2.8...v0.2.9) (2026-11-06)


### Bug Fixes

* **typescript:** coercion picks the same union branch however the union is spelled — ranked branches, flattened leaves, discriminator over leaves ([d454145](https://github.com/moostjs/atscript/commit/d454145b93566fb9ad21e5238ff1f34a9936730a))
## [0.2.8](https://github.com/moostjs/atscript/compare/v0.2.7...v0.2.8) (2026-11-06)


### Bug Fixes

* **cli:** db sync headings follow the run — failure or safe-mode pending never claims success or a stored hash ([da9b093](https://github.com/moostjs/atscript/commit/da9b093c8b163de303d5240d71bf1ba7d3c72263))
## [0.2.7](https://github.com/moostjs/atscript/compare/v0.2.6...v0.2.7) (2026-11-05)


### Bug Fixes

* **cli:** db sync exits 1 when an applied run leaves entries with errors ([3b0ffcc](https://github.com/moostjs/atscript/commit/3b0ffcc007d05d16710e069bfc3edb60ee32e580))


### Features

* **typescript:** export typeHasNormalizers (cached, current across runtime type writes) ([96e9574](https://github.com/moostjs/atscript/commit/96e95744cd526d4befdd875a902b1794987b89ed))
## [0.2.6](https://github.com/moostjs/atscript/compare/v0.2.5...v0.2.6) (2026-11-05)


### Bug Fixes

* coerceForType picks the union member the validator accepts (discriminator, shape, literals after normalizers) in linear time; normalizeForType judges branches with the pipe's options; parallel builds no longer report Unknown member id ([b746dfb](https://github.com/moostjs/atscript/commit/b746dfbebaa1f912931b4665ef06dc7d9acb0e8a))
## [0.2.5](https://github.com/moostjs/atscript/compare/v0.2.4...v0.2.5) (2026-11-05)


### Features

* [@normalize](https://github.com/normalize).* annotations with normalizeForType applied by the validator pipe, and buildJsonSchema options (titles, descriptions, enums, closed objects) ([86607a7](https://github.com/moostjs/atscript/commit/86607a7ce803de54419f2b5143c8352ce0158762))
* expression user texts, translateServed and $i18n for served types; moost-validator lists errors under errors ([0944744](https://github.com/moostjs/atscript/commit/09447444fd966c472f539c3302a0b432d5bfc4d1))
### ⚠ Breaking changes

* **moost-validator:** the 400 body lists errors under `errors` (the same envelope as `@atscript/moost-db`); `_body` is gone. Read `body.errors` instead of `body._body`. Entries are unchanged (`path`, `message`, `code`, `params`).

## [0.2.4](https://github.com/moostjs/atscript/compare/v0.2.3...v0.2.4) (2026-11-03)


### Features

* [@annotate](https://github.com/annotate).reset, unknown primitive, .as import suffix, value annotation arguments and user-text annotation flag ([4a2684d](https://github.com/moostjs/atscript/commit/4a2684d094dae0dc85809cf2eeba8a08b3b668ea))
* **typescript:** validator error codes and params with localizeErrors, discriminated-union errors, [@expect](https://github.com/expect).message, [@expect](https://github.com/expect).minKeys/maxKeys, [@expect](https://github.com/expect).int message ([03a605b](https://github.com/moostjs/atscript/commit/03a605bbcce303b21c3d73d9672cee3eb1966d8b))
## [0.2.3](https://github.com/moostjs/atscript/compare/v0.2.2...v0.2.3) (2026-11-03)

### Notes

* Same code as 0.2.2. The npm registry withheld `@atscript/typescript@0.2.2` (it never became installable), so 0.2.3 republishes all four packages together. Use 0.2.3.

## [0.2.2](https://github.com/moostjs/atscript/compare/v0.2.1...v0.2.2) (2026-11-03)

### Dependencies

* **core:** `glob` ^14.0.3, which clears the glob / minimatch / brace-expansion advisories reported against 0.2.1. Remove any `@atscript/core>glob` override you added.

### Notes

* `@atscript/typescript@0.2.2` is not installable (withheld by the registry); use 0.2.3.

## [0.2.1](https://github.com/moostjs/atscript/compare/v0.2.0...v0.2.1) (2026-11-03)

### Dependencies

* **moost-validator, typescript:** moost ^0.7.0 and wooks ^0.8.0.

# [0.2.0](https://github.com/moostjs/atscript/compare/v0.1.110...v0.2.0) (2026-11-03)


### Bug Fixes

* **core,typescript:** blocks never change structure (STRUCT-N3), self-splitting blocks and circular chain refs are compile errors, build-time load check replaces the runtime cycle guard, on-demand component model, generated statements no longer wait on each other ([6e87e20](https://github.com/moostjs/atscript/commit/6e87e20475c30eafb8d08a0d66ed1727b6878710))
* **core:** a merged field is identified by its contributors (POS-1b), multi-field phantom paths keep the common phantom primitive (POS-1c), blocks never make U5, distributed branch items layer over contributors typed by the merge ([cd322b0](https://github.com/moostjs/atscript/commit/cd322b02bd0b5600e5b144c792252421482ab479))
* **core:** annotation type checks resolve chain refs through unions ([e8c7e28](https://github.com/moostjs/atscript/commit/e8c7e284c9a306841b347ae020cbfaf696b3ea76))
* **core:** type paths through unions resolve once with the blocks they depend on (split chains), readers count splits like generated JS, LSP lists a field once; as-copy views, idempotent unmergeable intersections, merged fields of one node never make U5 ([73106dc](https://github.com/moostjs/atscript/commit/73106dc282eb398fb0546530a0d00cb6240475b3))
* diamond layer reads, plugin sub-validation strips (STRIP-2), shared strip helpers, 0.2.0 upgrade notes ([5a33bc9](https://github.com/moostjs/atscript/commit/5a33bc931beafc4c5a4db7fd146dcd012dc17e94))
* **typescript:** blocks on an annotate-as copy of a union root walk the root's union item (seed 7517) ([e030af6](https://github.com/moostjs/atscript/commit/e030af6f6bb4adb51ef9fc752cbcfd02fd5ad0ef))


### Features

* **core)!: one type-path rule through unions (CHAIN-1:** unwindType fields, LSP, .d.ts TAtscriptField, phantom rule; merged-field never check counts a contributor once (DEDUP-1) ([7e1d744](https://github.com/moostjs/atscript/commit/7e1d7445b39b667ed438b8e885aa4d8ced54242f))


### Performance Improvements

* cache flattened layered metadata reads, one write rule for both engines ([95c3447](https://github.com/moostjs/atscript/commit/95c34478d339e4151415b2ea568e738389dd254d))
### Upgrade notes (0.2.0)

* **typescript:** strip now deletes unknown keys only when validation passes; a rejected union branch or failed validation no longer strips (`unknownProps: 'strip'`)
* **typescript:** a validator plugin's `ctx.validateAnnotatedType(...)` call that returns `false` strips nothing, as a rejected union branch; a plugin trying alternatives (`a || b`) strips what the union `a | b` would (`unknownProps: 'strip'`)
* **typescript:** a raw metadata write, a node's map swapped (`node.metadata = X`) or metadata edited in place instead of through `set` / `delete` / `annotate()`, now needs `invalidateCompiledValidators()` for interpreted validation and every metadata reader too, not only compiled checks (layered metadata reads are cached)
* **typescript:** modules generated by 0.1.110 or earlier must be regenerated: they call runtime builder methods 0.2.0 removed (`refTo`, `cloneRefProp`); rebuild every package that ships generated `.as` code. Hand-built types use `defineAnnotatedType().ref(Target)` / `.ref(Target, ['field'])` instead of `refTo`
* **core:** a type path through a union (`v?: M.work.h` with `type M = Job | null`, or `work?: Job | null`) now resolves through the branches that have each property; a typo'd member there (`M.work.hh`) is a compile error (`Unknown member`) where it was silently accepted, and a path mixing `phantom` and data fields across branches is a compile error
* **core (plugin API):** `doc.unwindType(name, chain)` / `doc.unwindRef(ref)` on a type path through a union return the field (`node` = its prop) instead of the union; a path reaching several fields returns `fields` (each `{ def, doc, node }`) with `def` a `|` group of their types and no `node`. The same field (a declared property, or a merged property with the same contributors) reached through several branches with the same blocks at or below it is one field
* **typescript:** `.d.ts` files write each step of a type path as `TAtscriptField<T, "k">` (new type-only export of `@atscript/typescript/utils`) instead of `T["k"]`
* **core:** an interface extending a union of two or more non-`null` branches (`interface Post extends Content` with `type Content = Article | Video`) is a compile error ("An interface can't extend a union; use a merge"); it used to build a class without the parent's props. Write a merge instead: `type Post = Content & { … }`. Extending an alias of `X | null` still works as extending `X`
* **core (plugin API):** `resolveFieldRefAt(token, doc)` and `resolveQueryFieldRef(node, doc, scope)` return `undefined` for a field path naming several fields through a union; the new `resolveFieldRefsAt(token, doc)` returns every field
* **core:** blocks never change structure: a type path naming one declared field through several branches is one type for `extends`, merges (and their `never`), distribution and the `.d.ts`, even where blocks make it several fields for annotations — `interface X extends Z` with `type Z = U.work.h` keeps its props, `Z & H` is `H`, whether the block is in the same file or another
* **core:** a merged or inherited field whose type reaches that same field through a type path (`interface I0 { c?: M0.c }` with `type M0 = I0 & I2`; also through `| null`, `extends` or an `as` copy) is a compile error ("Circular chain reference … it resolves to itself"); it used to overflow the stack
* **core:** a block whose own path goes through a type path it splits (`annotate T { work.h.x.y }` with `interface H { x?: U.work.h }`, `type U = T | Other`) is a compile error: "A block's path can't cross the type path it splits." Every route crosses (an alias, an array item, `| null`, another type path naming it, an `&` operand), and blocks whose landings depend on each other's splits are all errors; to annotate every branch, put the block on the union (`annotate U { work.h.x.y }`). Which fields a type path through a union names counts the blocks of every file connected to it by imports, in either direction (the files generated code loads together), including a sibling file that gets the "applies only in builds including this file" warning
* **core (plugin API):** internal exports for the first-party TypeScript plugin and VS Code server, not a supported plugin API: `componentOf(doc)` / `TComponent` (a document's import component), `AtscriptDoc.componentStructure()` and `StructureModel.complete()` (the component's structure model, resolved on demand), `fieldRefTokens` and `distinctFields` (each field of a type path once)
* **typescript:** a production build loads every generated module, and every import cycle from each of its modules, and fails when any load throws ("the generated code fails to load … — an internal code generation error, please report it"): one-shot `vite build`, Rollup and Rolldown builds and the `asc` CLI build check; esbuild, webpack, Rspack and Farm builds check with the new `unplugin-atscript` option `loadCheck: true` (`loadCheck` forces the check on or off on any bundler); watch builds (`vite build --watch`, `rollup -w`, `rolldown --watch`), dev servers, HMR and the editor never check. In the programmatic API `build().generate()` / `.write()` do not check unless wrapped in the new `withLoadCheck(fn)` export of `@atscript/typescript`. A generated module in no import cycle whose statements wait for each other throws when imported instead of importing half-built. An `annotate T as X` copy's shells are their own statements (`$sh`), as a block's are
* **core (plugin API):** a plugin's `render(doc, format, options)` gets the render's options (`TAtscriptRenderOptions`: `loadCheck`), passed by `AtscriptDoc.render(format, options)`; a plugin wrapping another's `render` must pass them on
* **core (plugin API):** the annotations a chain ref inherits from its field (`doc.evalAnnotationsForNode` with blocks) include the blocks every type on the way writes on that field — `v: Order.customer.name` with `annotate Customer { name }` too, not only blocks on `Order`

## [0.1.110](https://github.com/moostjs/atscript/compare/v0.1.109...v0.1.110) (2026-10-19)


### Features

* **typescript:** opt-in build-time compiled validators ([12f5715](https://github.com/moostjs/atscript/commit/12f571545fe01168880aea7ea9c95fccf924662c))
## [0.1.109](https://github.com/moostjs/atscript/compare/v0.1.108...v0.1.109) (2026-10-19)


### Bug Fixes

* strings ending in an escaped backslash terminate; document raw string literals ([9975aa3](https://github.com/moostjs/atscript/commit/9975aa3f650ab4d22e53b093a7e1f005dfe0e026))


### Features

* add [@expect](https://github.com/expect).exclusiveMin/exclusiveMax, render hover examples on separate lines ([5cd99ce](https://github.com/moostjs/atscript/commit/5cd99ceba19c61ba65bfe2ea28d8b4957eb9b4f1))


### Performance Improvements

* validator fast path handles root-level strip and early unknown-key failure ([8536c7f](https://github.com/moostjs/atscript/commit/8536c7f0218323b2b1cd112beac8852a604b2a5c))
## [0.1.108](https://github.com/moostjs/atscript/compare/v0.1.107...v0.1.108) (2026-10-19)


### Bug Fixes

* **core:** accept comments after annotations; LSP and grammar ignore comments ([8c672ec](https://github.com/moostjs/atscript/commit/8c672ec3b1f6ceab7ef78abc629c3b49d3e299af))


### Performance Improvements

* **typescript:** compiled plans for array items in validator pre-check; safe literal error printing ([8757ca4](https://github.com/moostjs/atscript/commit/8757ca4c332a35df907585d1f7349356d47be4b9))
## [0.1.107](https://github.com/moostjs/atscript/compare/v0.1.106...v0.1.107) (2026-10-10)
## [0.1.106](https://github.com/moostjs/atscript/compare/v0.1.105...v0.1.106) (2026-10-10)


### Bug Fixes

* **core:** number.timestamp.updated applies db.default.now + db.onUpdate.now (auto-set on every write) ([4381647](https://github.com/moostjs/atscript/commit/438164738f585488db89fb7aeb55ca528e79cf66))
## [0.1.105](https://github.com/moostjs/atscript/compare/v0.1.104...v0.1.105) (2026-10-10)


### Features

* **typescript:** expose the validated root type to validator plugins (ctx.root) ([73152ef](https://github.com/moostjs/atscript/commit/73152eff69c7a5ee725beb26f80e7a859cf25333))
## [0.1.104](https://github.com/moostjs/atscript/compare/v0.1.103...v0.1.104) (2026-10-10)


### Bug Fixes

* **core:** primitive-extension annotations apply to plain props and aliases (timestamp.created default, string.required) ([c25c531](https://github.com/moostjs/atscript/commit/c25c531eb8e8390feb4bb65eb1b1f82110f6d4e4))
## [0.1.103](https://github.com/moostjs/atscript/compare/v0.1.102...v0.1.103) (2026-10-09)
## [0.1.102](https://github.com/moostjs/atscript/compare/v0.1.101...v0.1.102) (2026-10-09)


### Performance Improvements

* validator fast pre-check, cached pipe validators, faster coerce/unions; fix: enforce 0 bounds ([d87abda](https://github.com/moostjs/atscript/commit/d87abda4ea79c2e115d7cd8e44bbe64717255f66))
## [0.1.101](https://github.com/moostjs/atscript/compare/v0.1.100...v0.1.101) (2026-10-08)


### Features

* **typescript:** serialize annotationOverrides — per-node annotation add/replace/remove ([0bc2607](https://github.com/moostjs/atscript/commit/0bc2607ae0fc0a4e4477c1a5c23ad2884d1d0256))
## [0.1.100](https://github.com/moostjs/atscript/compare/v0.1.99...v0.1.100) (2026-10-06)


### Features

* bound annotation type refs, own $ref serialization, annotate-block args, valueScope; reject non-finite numbers ([512a06d](https://github.com/moostjs/atscript/commit/512a06dd54ba682d0b2e9314026f657ef0da4c0c))
## [0.1.99](https://github.com/moostjs/atscript/compare/v0.1.98...v0.1.99) (2026-10-03)


### Features

* **core:** expr and order backtick argument kinds with arithmetic and LSP support ([edd9d03](https://github.com/moostjs/atscript/commit/edd9d0303ceb3ee1b7f696c35e271844ea332d8b))
## [0.1.98](https://github.com/moostjs/atscript/compare/v0.1.97...v0.1.98) (2026-09-30)
## [0.1.97](https://github.com/moostjs/atscript/compare/v0.1.96...v0.1.97) (2026-09-29)
## [0.1.96](https://github.com/moostjs/atscript/compare/v0.1.95...v0.1.96) (2026-09-29)


### Bug Fixes

* **vscode:** drop stale vsce>minimatch@3 override; vsce 3.9 needs minimatch 10 ([e56032d](https://github.com/moostjs/atscript/commit/e56032d453f4c426793467fc9450b4e01400b0dc))
* **vscode:** pin @types/vscode to engines floor (~1.80) so vsce publish passes ([5f6aaee](https://github.com/moostjs/atscript/commit/5f6aaeef5b17e79cf387e051c186305fe0364527))
## [0.1.95](https://github.com/moostjs/atscript/compare/v0.1.94...v0.1.95) (2026-09-29)


### Bug Fixes

* **typescript:** same-file plain refs record ref like imported ones; clones keep ref ([bf286b0](https://github.com/moostjs/atscript/commit/bf286b055c351d22014ba4d6cc288286e2cb945d))
## [0.1.94](https://github.com/moostjs/atscript/compare/v0.1.93...v0.1.94) (2026-09-28)


### Features

* **core,vscode:** plugin-owned LSP field scopes (fieldScope, refFilter) for annotation args ([8a22c06](https://github.com/moostjs/atscript/commit/8a22c0623d017e6a9a69605e3113dd89b794c967))
## [0.1.93](https://github.com/moostjs/atscript/compare/v0.1.92...v0.1.93) (2026-09-18)


### Features

* **core,typescript:** db-sync refused runs, JSON entry fields, shared DB-entity rule, flat | null ([45d15e1](https://github.com/moostjs/atscript/commit/45d15e1a048317b2e2416c4b1ea4883212a6b342))
## [0.1.92](https://github.com/moostjs/atscript/compare/v0.1.91...v0.1.92) (2026-09-17)


### Bug Fixes

* **vscode:** re-check dependants when a closed .as file changes on disk ([af07b91](https://github.com/moostjs/atscript/commit/af07b916ba34fc7d50b43250780cea5da9817312))


### Features

* **unplugin:** evict changed .as docs on watchChange and watch transitive imports (repo.closeDocument) ([9cced8e](https://github.com/moostjs/atscript/commit/9cced8e97e9ea01e6ce3caf64e0aeaeca3394f27))
## [0.1.91](https://github.com/moostjs/atscript/compare/v0.1.90...v0.1.91) (2026-09-17)


### Features

* **typescript:** ts({ moduleExtension }) replaces db-sync import patching; shared diagnostics collector ([720ce94](https://github.com/moostjs/atscript/commit/720ce9481aaa622567fdf0dcb0632b7a47e75651))
## [0.1.90](https://github.com/moostjs/atscript/compare/v0.1.89...v0.1.90) (2026-09-17)


### Bug Fixes

* **core:** comparison operators inside parenthesized query expressions; query diagnostics get real ranges ([023c8c0](https://github.com/moostjs/atscript/commit/023c8c056cbb41e3d94e8881ac7352556a0ff333))


### Features

* **cli:** never emit on errors, atomic writes; db sync keeps the source tree, aborts on partial inventory, config.models hook ([d0643df](https://github.com/moostjs/atscript/commit/d0643df55ed84b26e83a03bf1f32a58ccc19342b))
* **unplugin:** root option + Vite root pickup via configResolved; prebundle @atscript/typescript/utils ([c8ae1b7](https://github.com/moostjs/atscript/commit/c8ae1b7087a737165e06f70e46a7b55654d77602))
## [0.1.89](https://github.com/moostjs/atscript/compare/v0.1.88...v0.1.89) (2026-07-29)
## [0.1.88](https://github.com/moostjs/atscript/compare/v0.1.87...v0.1.88) (2026-07-29)


### Bug Fixes

* pin @prostojs/dye to 0.4.9 for rolldown define compatibility ([d8fc0f4](https://github.com/moostjs/atscript/commit/d8fc0f45cffdfad925daedcc2ca0bfdec084b109))
## [0.1.87](https://github.com/moostjs/atscript/compare/v0.1.86...v0.1.87) (2026-07-29)
## [0.1.86](https://github.com/moostjs/atscript/compare/v0.1.85...v0.1.86) (2026-07-24)



## [0.1.85](https://github.com/moostjs/atscript/compare/v0.1.84...v0.1.85) (2026-07-17)



## [0.1.84](https://github.com/moostjs/atscript/compare/v0.1.83...v0.1.84) (2026-07-16)


### Features

* **moost-validator:** add coercionPipe/UseCoercionPipe for route/query param coercion ([dcd8b7e](https://github.com/moostjs/atscript/commit/dcd8b7ebf884e791069606dd578cf56947309caa))
* **typescript:** add coerceForType/coerceScalar string-transport coercion utils ([5011252](https://github.com/moostjs/atscript/commit/50112524d3971d1c366c053eda242fb1f206c670))
* **typescript:** asc db sync --check/--format json|markdown/--out for CI gating ([911e75b](https://github.com/moostjs/atscript/commit/911e75b79a62e830f6f4e49e67271aa2fe4be70b))



## [0.1.83](https://github.com/moostjs/atscript/compare/v0.1.82...v0.1.83) (2026-07-11)



## [0.1.82](https://github.com/moostjs/atscript/compare/v0.1.81...v0.1.82) (2026-07-11)



## [0.1.81](https://github.com/moostjs/atscript/compare/v0.1.80...v0.1.81) (2026-07-10)



## [0.1.80](https://github.com/moostjs/atscript/compare/v0.1.79...v0.1.80) (2026-07-07)



## [0.1.79](https://github.com/moostjs/atscript/compare/v0.1.78...v0.1.79) (2026-07-02)


### Features

* scope annotation inheritance at ref boundaries via passedWhenReferred spec flag ([6a9d6c2](https://github.com/moostjs/atscript/commit/6a9d6c2556a4624759353bffe8fb0d6175d38cec))



## [0.1.78](https://github.com/moostjs/atscript/compare/v0.1.77...v0.1.78) (2026-06-18)


### Bug Fixes

* **typescript:** refTo patches the named base in place so type aliases keep their runtime type ([4e1f8db](https://github.com/moostjs/atscript/commit/4e1f8db4fa0fb4fad10adc717b40d06cea3fe3d3))



## [0.1.77](https://github.com/moostjs/atscript/compare/v0.1.76...v0.1.77) (2026-06-14)


### Bug Fixes

* **core:** defer type-introspecting annotation validation to diagnostic time so cross-file imported field types resolve ([820aeaf](https://github.com/moostjs/atscript/commit/820aeaf5cf1e397c5012b7abba19127854f6eb57))



## [0.1.76](https://github.com/moostjs/atscript/compare/v0.1.75...v0.1.76) (2026-06-11)


### Features

* **unplugin:** serve dts render for .as re-exports in declaration bundling and bump moost to ^0.6.27 ([bf479f6](https://github.com/moostjs/atscript/commit/bf479f61c0c694daefad3729e33d03d6ec87a4e3))



## [0.1.75](https://github.com/moostjs/atscript/compare/v0.1.74...v0.1.75) (2026-06-10)


### Bug Fixes

* **core:** make string.date/isoDate single alternation regex and revalidate docs/skill/wiki ([8a7c10e](https://github.com/moostjs/atscript/commit/8a7c10ec86bc770ccc35056d27e055216b2c66a5))



## [0.1.74](https://github.com/moostjs/atscript/compare/v0.1.73...v0.1.74) (2026-06-08)


### Bug Fixes

* **core:** resolve annotate-entry target type for imported and union/intersection targets ([67ffad0](https://github.com/moostjs/atscript/commit/67ffad0cec7545f16ffe18e6cb5fb020b780ec23))



## [0.1.73](https://github.com/moostjs/atscript/compare/v0.1.72...v0.1.73) (2026-06-08)


### Bug Fixes

* **core:** resolve annotate-entry target type for type-guarded annotations ([f5e5b5f](https://github.com/moostjs/atscript/commit/f5e5b5fc8516f5a82778c265e9d1008a5f5e7a9e))



## [0.1.72](https://github.com/moostjs/atscript/compare/v0.1.71...v0.1.72) (2026-06-08)


### Bug Fixes

* **core:** fold nested annotate-block fields into extends child ([8ee2c1b](https://github.com/moostjs/atscript/commit/8ee2c1b6be980e95c7ebde723a1b9334ecb1f316))



## [0.1.71](https://github.com/moostjs/atscript/compare/v0.1.70...v0.1.71) (2026-06-07)



## [0.1.70](https://github.com/moostjs/atscript/compare/v0.1.69...v0.1.70) (2026-06-05)


### Bug Fixes

* lazy+guarded atscript config probe in unplugin to avoid unhandled rejection when no config is found ([aef4c42](https://github.com/moostjs/atscript/commit/aef4c422f407649aba305deccd65a20b9a561543))



## [0.1.69](https://github.com/moostjs/atscript/compare/v0.1.68...v0.1.69) (2026-06-05)



## [0.1.68](https://github.com/moostjs/atscript/compare/v0.1.67...v0.1.68) (2026-06-02)



## [0.1.67](https://github.com/moostjs/atscript/compare/v0.1.66...v0.1.67) (2026-06-02)



## [0.1.66](https://github.com/moostjs/atscript/compare/v0.1.65...v0.1.66) (2026-05-31)



## [0.1.65](https://github.com/moostjs/atscript/compare/v0.1.64...v0.1.65) (2026-05-28)



## [0.1.64](https://github.com/moostjs/atscript/compare/v0.1.63...v0.1.64) (2026-05-26)


### Bug Fixes

* **core:** thread origin doc through extends so annotate-block annotations on a grandparent reach a child's flat prop view across files ([a9be5f9](https://github.com/moostjs/atscript/commit/a9be5f9ab58c3e06f7caa96ddfbd94d1693dce71))



## [0.1.63](https://github.com/moostjs/atscript/compare/v0.1.62...v0.1.63) (2026-05-26)


### Bug Fixes

* **core:** propagate annotate-block annotations to inherited props through extends ([25ef7e4](https://github.com/moostjs/atscript/commit/25ef7e45b1cd39af7db43895fe0951fb4939167b))



## [0.1.62](https://github.com/moostjs/atscript/compare/v0.1.61...v0.1.62) (2026-05-26)



## [0.1.61](https://github.com/moostjs/atscript/compare/v0.1.60...v0.1.61) (2026-05-26)



## [0.1.60](https://github.com/moostjs/atscript/compare/v0.1.59...v0.1.60) (2026-05-24)


### Bug Fixes

* **typescript:** use path-local ancestors in flattenAnnotatedType cycle guard so sibling refs to the same target type each expand ([fa12866](https://github.com/moostjs/atscript/commit/fa1286647751356eccf7d9dc8a63de7d062a1af4))



## [0.1.59](https://github.com/moostjs/atscript/compare/v0.1.58...v0.1.59) (2026-05-21)



## [0.1.58](https://github.com/moostjs/atscript/compare/v0.1.57...v0.1.58) (2026-05-20)



## [0.1.57](https://github.com/moostjs/atscript/compare/v0.1.56...v0.1.57) (2026-05-20)


### Bug Fixes

* fix atscript vscode extension ([e4e5638](https://github.com/moostjs/atscript/commit/e4e5638251e5b758f7334b4d4cd1df1ae7e55734))
* **vscode:** decode file:// URIs before fs access and surface inherited props in completions ([dcd2324](https://github.com/moostjs/atscript/commit/dcd232421bb11bd26c9cc8f088ade5bc12a8ef8c))



## [0.1.56](https://github.com/moostjs/atscript/compare/v0.1.55...v0.1.56) (2026-05-15)



## [0.1.55](https://github.com/moostjs/atscript/compare/v0.1.54...v0.1.55) (2026-05-14)


### Bug Fixes

* **moost-validator:** skip validation for @Optional params with undefined/null values ([9467be9](https://github.com/moostjs/atscript/commit/9467be95e8706bc88916995a9179a2a08b96b678))



## [0.1.54](https://github.com/moostjs/atscript/compare/v0.1.53...v0.1.54) (2026-05-12)



## [0.1.53](https://github.com/moostjs/atscript/compare/v0.1.52...v0.1.53) (2026-05-10)


### Features

* **typescript:** expose detectDiscriminator and TUnionDiscriminator from utils ([ce9055e](https://github.com/moostjs/atscript/commit/ce9055ee8f291eef876c05b6306655eb7547774a))



## [0.1.52](https://github.com/moostjs/atscript/compare/v0.1.51...v0.1.52) (2026-05-08)


### Bug Fixes

* **typescript:** synthesize imports for helpers reachable through cross-file extends ([c2c3ff6](https://github.com/moostjs/atscript/commit/c2c3ff65eeeac099194363f784738874f8e155ff))



## [0.1.51](https://github.com/moostjs/atscript/compare/v0.1.50...v0.1.51) (2026-05-07)



## [0.1.50](https://github.com/moostjs/atscript/compare/v0.1.49...v0.1.50) (2026-04-23)


### Features

* **typescript:** add @atscript/typescript/test-utils with prepareFixtures helper and gitignore fixture artifacts ([2c425f5](https://github.com/moostjs/atscript/commit/2c425f5752530a9fe2d2d49a59a4ba88f1f22cae))
* **typescript:** add fractional refDepth for shallow serialized ref targets ([f41d9d9](https://github.com/moostjs/atscript/commit/f41d9d95d830720037635c9684b90e978ec5383f))



## [0.1.49](https://github.com/moostjs/atscript/compare/v0.1.48...v0.1.49) (2026-04-22)

## [0.1.48](https://github.com/moostjs/atscript/compare/v0.1.47...v0.1.48) (2026-04-16)

## [0.1.47](https://github.com/moostjs/atscript/compare/v0.1.46...v0.1.47) (2026-03-24)

## [0.1.46](https://github.com/moostjs/atscript/compare/v0.1.45...v0.1.46) (2026-03-24)

### Features

- lossless serialization — fix $ref resolution and add refDepth option for FK refs ([61c6f3e](https://github.com/moostjs/atscript/commit/61c6f3eb714a14c46d0108d25a445ce979dc7928))

## [0.1.45](https://github.com/moostjs/atscript/compare/v0.1.44...v0.1.45) (2026-03-23)

### Bug Fixes

- default unknownAnnotation to error instead of allow ([26579cd](https://github.com/moostjs/atscript/commit/26579cd138c05e1ff6746da8637a0082a241e6fc))

## [0.1.44](https://github.com/moostjs/atscript/compare/v0.1.43...v0.1.44) (2026-03-22)

## [0.1.43](https://github.com/moostjs/atscript/compare/v0.1.42...v0.1.43) (2026-03-21)

## [0.1.42](https://github.com/moostjs/atscript/compare/v0.1.41...v0.1.42) (2026-03-21)

### Performance Improvements

- cache replace results in Validator and simplify build script ([216aaa9](https://github.com/moostjs/atscript/commit/216aaa9c49d9d09eac397b4f6fc98f687c96be61))

## [0.1.41](https://github.com/moostjs/atscript/compare/v0.1.40...v0.1.41) (2026-03-18)

### Performance Improvements

- optimize Validator — 3x faster than before, 1.3–2x faster than Zod ([0637e52](https://github.com/moostjs/atscript/commit/0637e52972aa29a2a54923f326a27ab5efd2d223))

## [0.1.40](https://github.com/moostjs/atscript/compare/v0.1.39...v0.1.40) (2026-03-17)

### Features

- add node_modules resolution for .as imports ([70ec466](https://github.com/moostjs/atscript/commit/70ec466c584df45c975dad463778477e5f9c0761))

## [0.1.39](https://github.com/moostjs/atscript/compare/v0.1.38...v0.1.39) (2026-03-15)

## [0.1.38](https://github.com/moostjs/atscript/compare/v0.1.37...v0.1.38) (2026-03-15)

### Bug Fixes

- **db-mysql:** handle number.int tags and expect.maxLength object format in type mapper ([e349220](https://github.com/moostjs/atscript/commit/e349220254fe8cdec28c5c8e0e1434ac9b21f280))
- **db-utils:** trigger lazy metadata build before reading adapter table options in resolveAndHash ([4e2c430](https://github.com/moostjs/atscript/commit/4e2c430d3603962c51fdb622d5d013a55ab52b9d))
- fix aggreagation with count \* ([44565ce](https://github.com/moostjs/atscript/commit/44565ce23db73e5472b9e66129c80d3274335959))
- fix aggregations with count \* ([54ca6a8](https://github.com/moostjs/atscript/commit/54ca6a8a92739f43b210985b4d4c61472edd33ad))
- fix collate bug ([3970eaa](https://github.com/moostjs/atscript/commit/3970eaa1c9acaa7426fdc49869c0634e7a403c62))
- fix increment defaults ([31921cc](https://github.com/moostjs/atscript/commit/31921ccbfea76e61d96e8319af436bfef638fd6b))
- fix mongo schema storing ([8327fe1](https://github.com/moostjs/atscript/commit/8327fe1e4ff5b9207e0f7d1805873587252896de))
- lint errors, unused imports, dead code, and barrel re-exports ([c49cffa](https://github.com/moostjs/atscript/commit/c49cffaad04abae9b84938a341a1a013c55377a5))
- mongodb collate option support ([756253f](https://github.com/moostjs/atscript/commit/756253f9682ca94db9332218cd854814a50ac8bf))
- omit explicit column ordering for MySQL FULLTEXT indexes ([3f1b686](https://github.com/moostjs/atscript/commit/3f1b686fd3f276386675b522e3c57c7f6d7c33d2))
- read db.search.filter as string[] not object[] and remove redundant type casts in MongoAdapter ([e1a6e39](https://github.com/moostjs/atscript/commit/e1a6e3991cb3f091e3cbbf97513b607b194cd640))
- resolve lint errors and TS type mismatches in vector search code ([04f1ebd](https://github.com/moostjs/atscript/commit/04f1ebd718434bcff391138be4e14af5e91f9f12))
- restore count(\*) wildcard skip in validateInsights lost in 58481fe ([f05f1a2](https://github.com/moostjs/atscript/commit/f05f1a2974950ae14ed44f7b70d7cedc01ecdc0e))
- run FK validation outside transaction context to prevent MongoDB session mismatch ([10d482d](https://github.com/moostjs/atscript/commit/10d482d8b121dab83c570a8b4c6d3a93878f1fad))
- skip count(\*) wildcard in validateInsights ([1eab608](https://github.com/moostjs/atscript/commit/1eab608d98d3883e608727f7784b4c1b52572678))
- use MongoDB Convenient Transaction API and remove counter session participation ([92d7ef0](https://github.com/moostjs/atscript/commit/92d7ef05ea97e5c5e99e6e304bfca7079cdad673))

### Features

- add aggregate query dispatch to moost-db HTTP controller via $groupBy detection ([2467ce1](https://github.com/moostjs/atscript/commit/2467ce18b401922d2ce89ac64ff81af10b42c9be))
- add aggregation annotations and [@db](https://github.com/db).view.having ([ac89380](https://github.com/moostjs/atscript/commit/ac893801398ed181f99bfd519475d7de2930965d))
- add aggregation infrastructure — UniquSelect, dimensions/measures, field mapping, and aggregate() with validation ([28e3037](https://github.com/moostjs/atscript/commit/28e3037d5621271926a1eacddc69e59dd3a4afb4))
- add aggregation pipeline support to MongoDB adapter (Phase 6) ([5689e01](https://github.com/moostjs/atscript/commit/5689e015063a769cc7a54512bb01f1720b1a32d9))
- add aggregation support to MySQL adapter ([58481fe](https://github.com/moostjs/atscript/commit/58481fe22fbf82e0af02e551d901b178cfcef1e3))
- add generic vector search annotations ([@db](https://github.com/db).search.vector, [@db](https://github.com/db).search.filter, db.vector) replacing mongo-specific ones ([f87efd4](https://github.com/moostjs/atscript/commit/f87efd43a23b2dec5da9ffd7522fb237bcf58725))
- add GROUP BY and HAVING support to aggregate view SQL/pipeline generation ([d0ca5a0](https://github.com/moostjs/atscript/commit/d0ca5a01a7dff722e0c6f555182b9b57aa87203c))
- add GROUP BY SQL generation and SqliteAdapter.aggregate() for aggregate queries ([2a95501](https://github.com/moostjs/atscript/commit/2a95501868efb08f21e62d9ca229275ddfacd15e))
- add PostgreSQL adapter with pgvector, CITEXT, batched inserts, and paramPlaceholder support ([d2e6ee9](https://github.com/moostjs/atscript/commit/d2e6ee99d7bb294d728b542ff2c708d04f1b7a1b))
- add vector search support to moost-db controller via $vector query param ([f7e135b](https://github.com/moostjs/atscript/commit/f7e135ba3641d63ac668b6305aac6071753dee4b))
- auto-index dimension fields during schema sync (Phase 8) ([cb06ae4](https://github.com/moostjs/atscript/commit/cb06ae47e2c78c672739a6583ecf9f2d37cbc7a9))
- **db-utils:** unified table option introspection and diffing for schema sync ([a11dfb0](https://github.com/moostjs/atscript/commit/a11dfb05d820a25b13d6f1c1f7908b6bfc01077f))
- emit **dim/**measure types and dimensions/measures arrays in codegen ([bdaf591](https://github.com/moostjs/atscript/commit/bdaf591232050ce2180f51e3d53e1cef312239ad))
- implement FTS5 full-text search in SQLite adapter ([f5d47c0](https://github.com/moostjs/atscript/commit/f5d47c04673daf521d3f1ecb5f35d37f9c3dd5a5))

## [0.1.37](https://github.com/moostjs/atscript/compare/v0.1.36...v0.1.37) (2026-03-11)

### Features

- change vector search api ([13966a6](https://github.com/moostjs/atscript/commit/13966a60ff661ad1d7fd0ef8f4d67ccb68dec9b6))

## [0.1.36](https://github.com/moostjs/atscript/compare/v0.1.35...v0.1.36) (2026-03-10)

### Bug Fixes

- bug fixes ([acaaa3e](https://github.com/moostjs/atscript/commit/acaaa3e56fe1b4dfc9b6312238d51a6ac1f46cfa))
- bug fixes ([3af64f2](https://github.com/moostjs/atscript/commit/3af64f25c606e58dbc57a1b196c9fa8f4cf448dd))
- bug fixing ([e8c3e20](https://github.com/moostjs/atscript/commit/e8c3e2044e937a87ebc0ec8687ed8af0f3aaa83e))
- bug fixing ([adc36de](https://github.com/moostjs/atscript/commit/adc36de6e85b1d7400fbaa189b015018e61f9a7e))
- bugs fixed ([fab9b5c](https://github.com/moostjs/atscript/commit/fab9b5cddcb1c1b07189383e23c9c290004ecba6))
- db bugs fixing ([13c8c53](https://github.com/moostjs/atscript/commit/13c8c53286e1c2532cf4ff1d368e60783b0a3c2b))
- fix bugs ([c6c125a](https://github.com/moostjs/atscript/commit/c6c125a5cf91915815899b22a84dc93d1e4b65c2))
- fix bugs ([e818cd6](https://github.com/moostjs/atscript/commit/e818cd6826329fdf1ef8efea486c862051472d91))
- fix bugs ([2c0c0c0](https://github.com/moostjs/atscript/commit/2c0c0c0fe7729cc134dabb07528a1f350f9c8fe5))
- fix validations to be on top level ([01319d6](https://github.com/moostjs/atscript/commit/01319d64e38584237445bc656e00c4b04ebe937b))
- more bugs fixed ([f8e3d6b](https://github.com/moostjs/atscript/commit/f8e3d6b5697141f89b6f67e85fbbe37ade81c2b9))
- snapshot-based schema sync with type/nullable/default change detection and external view validation ([c66c9ed](https://github.com/moostjs/atscript/commit/c66c9edd2a57a6ec39e5e134cbb22d51c1e7de4c))

### Features

- move array patch operators to generic db layer with FROM/VIA operator support ([0020303](https://github.com/moostjs/atscript/commit/0020303fbe1fcb95140263cd9e5247ff4a99ee88))

## [0.1.35](https://github.com/moostjs/atscript/compare/v0.1.34...v0.1.35) (2026-03-07)

### Features

- **core:** leaf annotation can be branch ([da59570](https://github.com/moostjs/atscript/commit/da5957015c791718e89376895ea9992f7cf019a4))
- db sync ([a4ef495](https://github.com/moostjs/atscript/commit/a4ef4954c96c5f5a467e6c32deb574d9acd028f4))
- **db:** add deep inserts ([03d9632](https://github.com/moostjs/atscript/commit/03d9632e94c8c1495a6dde08ecf26f5739c13922))
- **db:** add support for batch deep inserts ([cd7b90a](https://github.com/moostjs/atscript/commit/cd7b90a45e6bd28ab8ee5f7d39be22f905ef2597))
- **db:** add sync in cli ([a971b06](https://github.com/moostjs/atscript/commit/a971b0629d0aa9eafa295f05b25e01059dbd2cb3))
- **db:** add trasactions ([366b75d](https://github.com/moostjs/atscript/commit/366b75d2088ffa7649ea427f81f802bc8475817d))
- **db:** phase 3 implemented ([539bfb6](https://github.com/moostjs/atscript/commit/539bfb6c3c93d52df5f9e3b5f6ef1dd6ba1403ad))
- **db:** schema migrations — column renames, [@db](https://github.com/db).sync.method drop/recreate, table tracking, [@db](https://github.com/db).mongo.capped ([e264deb](https://github.com/moostjs/atscript/commit/e264deb176fcf97b53fdf230a832879a848c090b))
- deep updates/patches ([5aadc97](https://github.com/moostjs/atscript/commit/5aadc97540ba7f59f326abcda0c3d4053247fb2c))
- improve typesafe ([b4988ef](https://github.com/moostjs/atscript/commit/b4988efb787b9cf4f72845e522ab9cf46fae354f))

## [0.1.34](https://github.com/moostjs/atscript/compare/v0.1.33...v0.1.34) (2026-03-05)

### Features

- db phase 2 implemented ([bb77077](https://github.com/moostjs/atscript/commit/bb7707793340947e5e03e77f7aea81c095943a4d))

## [0.1.33](https://github.com/moostjs/atscript/compare/v0.1.32...v0.1.33) (2026-03-05)

### Bug Fixes

- add unique indexes to \_\_pk type ([7feb54e](https://github.com/moostjs/atscript/commit/7feb54e6b3572645ddae07c880359b382cb62710))
- improve mongo \_\_pk type ([958a4c6](https://github.com/moostjs/atscript/commit/958a4c6bb5252449a4e75da9a79658a77baf7256))

## [0.1.32](https://github.com/moostjs/atscript/compare/v0.1.31...v0.1.32) (2026-03-05)

### Bug Fixes

- fix tests ([bd0953d](https://github.com/moostjs/atscript/commit/bd0953df596ea2a58b904fab67ca674d6e2aa84a))
- **LSP:** fix props usage list ([7bdb85b](https://github.com/moostjs/atscript/commit/7bdb85b8ad9fad95a4d793a6ff530f6375364c34))

### Features

- add generic moost db controller ([20ba118](https://github.com/moostjs/atscript/commit/20ba118a05298d943da8fa117a23c3b886153c1a))
- add primary key type safety ([9f97c19](https://github.com/moostjs/atscript/commit/9f97c1975bca7f4d66ed485ff35276161849840a))
- implement moost db controller ([fbfd8ed](https://github.com/moostjs/atscript/commit/fbfd8edf594bd1e5325380be90e06a791d67b5c9))

## [0.1.31](https://github.com/moostjs/atscript/compare/v0.1.30...v0.1.31) (2026-03-03)

### Features

- **db:** add db.json annotation and improve filter expression type safety ([7a68d47](https://github.com/moostjs/atscript/commit/7a68d470997506b982ef2dffda692e56e9f5cdf1))

## [0.1.30](https://github.com/moostjs/atscript/compare/v0.1.29...v0.1.30) (2026-03-02)

### Features

- **core:** add support for interface extends ([59b8452](https://github.com/moostjs/atscript/commit/59b84528bd911df666b1e912b30ece34fe5eb79b))

## [0.1.29](https://github.com/moostjs/atscript/compare/v0.1.28...v0.1.29) (2026-03-02)

### Features

- migrate filters to uniqu ([11b3f12](https://github.com/moostjs/atscript/commit/11b3f12974c41de1eefc58b067299f63ef64e4c5))

## [0.1.28](https://github.com/moostjs/atscript/compare/v0.1.27...v0.1.28) (2026-02-28)

### Features

- add db integrations (experimental) ([49178ce](https://github.com/moostjs/atscript/commit/49178ce09a884e19620c524f773c7c189710d2f6))

## [0.1.27](https://github.com/moostjs/atscript/compare/v0.1.26...v0.1.27) (2026-02-26)

## [0.1.26](https://github.com/moostjs/atscript/compare/v0.1.25...v0.1.26) (2026-02-23)

### Bug Fixes

- **typescript:** clone refs in mutating annotate and inline refs in non-mutating annotate to fix deep path annotations ([d3fe70d](https://github.com/moostjs/atscript/commit/d3fe70dfb12c5966fc463e63cbe4b6c07c2f09cd))

### Features

- **typescript:** add $defs/$ref, type id, mergeJsonSchemas, and fromJsonSchema $ref resolution to JSON Schema support ([2dd2855](https://github.com/moostjs/atscript/commit/2dd2855b8fbc3e13a44728ca61eba311ca52675e))

## [0.1.25](https://github.com/moostjs/atscript/compare/v0.1.24...v0.1.25) (2026-02-22)

### Features

- **typescript:** auto-detect discriminated unions in toJsonSchema ([bc37917](https://github.com/moostjs/atscript/commit/bc37917c0b40c4fdcc385ba3a7ea5f8cf8bd6d61))

## [0.1.24](https://github.com/moostjs/atscript/compare/v0.1.23...v0.1.24) (2026-02-22)

### Bug Fixes

- improve example generation ([c376569](https://github.com/moostjs/atscript/commit/c376569f3c120ad5d7c7f25137409fa68c79d1f8))

## [0.1.23](https://github.com/moostjs/atscript/compare/v0.1.22...v0.1.23) (2026-02-22)

### Features

- **unplugin:** create multiple exports for bundlers ([0a4ea00](https://github.com/moostjs/atscript/commit/0a4ea00d8d9edc19fdeb0a2a340f223354ab1a40))

## [0.1.22](https://github.com/moostjs/atscript/compare/v0.1.21...v0.1.22) (2026-02-21)

### Features

- add type utility TAtscriptDataType ([7348267](https://github.com/moostjs/atscript/commit/7348267eae8506980af253631f73bf7f7ca0a87b))

## [0.1.21](https://github.com/moostjs/atscript/compare/v0.1.20...v0.1.21) (2026-02-21)

### Features

- add toExampleData() ([d1be890](https://github.com/moostjs/atscript/commit/d1be89013ed8e02a23366f97d2ff35989de216fc))

## [0.1.20](https://github.com/moostjs/atscript/compare/v0.1.19...v0.1.20) (2026-02-21)

### Features

- add skill setup ([fa15cd5](https://github.com/moostjs/atscript/commit/fa15cd55139e648d83972263ae156946a1d2ef0b))
- **ts:** add createDataFromAnnotatedType ([914edd6](https://github.com/moostjs/atscript/commit/914edd603772fafc506f53308ece54ae4ce12d0a))

## [0.1.19](https://github.com/moostjs/atscript/compare/v0.1.18...v0.1.19) (2026-02-20)

### Bug Fixes

- fix typo ([2375f7c](https://github.com/moostjs/atscript/commit/2375f7c77989f3d3fb8467f3630ed9e4293298ac))

## [0.1.18](https://github.com/moostjs/atscript/compare/v0.1.17...v0.1.18) (2026-02-20)

### Bug Fixes

- fix flatten optional flag lost ([cdcb827](https://github.com/moostjs/atscript/commit/cdcb8274b19d34ecb42999e03ebc8a86dc5ccbfb))
- fix primitive annotations in props complex types ([8d3932f](https://github.com/moostjs/atscript/commit/8d3932fc21298ad40424beb924106d44a6697183))

## <small>0.1.17 (2026-02-19)</small>

- fix: merge metadata and declaration order fix ([56e9f13](https://github.com/moostjs/atscript/commit/56e9f13))

## <small>0.1.16 (2026-02-18)</small>

- fix: fix suggestions for annotate block ([80ba558](https://github.com/moostjs/atscript/commit/80ba558))

## <small>0.1.15 (2026-02-18)</small>

- refactor: expect.filled -> meta.required ([52a1f7d](https://github.com/moostjs/atscript/commit/52a1f7d))

## <small>0.1.14 (2026-02-18)</small>

- feat: add expect.filled annotation ([bb7f1fe](https://github.com/moostjs/atscript/commit/bb7f1fe))

## <small>0.1.13 (2026-02-18)</small>

- fix: propagate type metadata to array typed props ([587b89e](https://github.com/moostjs/atscript/commit/587b89e))
- docs: update ([4a219d5](https://github.com/moostjs/atscript/commit/4a219d5))

## <small>0.1.12 (2026-02-17)</small>

- feat(vscode): add restart command ([e976794](https://github.com/moostjs/atscript/commit/e976794))

## <small>0.1.11 (2026-02-17)</small>

- chore: add oxc-disable to generated files ([9802ec2](https://github.com/moostjs/atscript/commit/9802ec2))
- chore: add oxc-disable to generated files ([c488f3a](https://github.com/moostjs/atscript/commit/c488f3a))
- chore: add oxc-disable to generated files ([53b88ad](https://github.com/moostjs/atscript/commit/53b88ad))

## <small>0.1.10 (2026-02-17)</small>

- feat: add external context to validator ([5663c23](https://github.com/moostjs/atscript/commit/5663c23))

## <small>0.1.9 (2026-02-17)</small>

- feat: extract flattenAnnotatedType to typescript module ([89fb70f](https://github.com/moostjs/atscript/commit/89fb70f))

## <small>0.1.8 (2026-02-16)</small>

- fix: include phantom props in serialization ([60bb4d7](https://github.com/moostjs/atscript/commit/60bb4d7))

## <small>0.1.7 (2026-02-16)</small>

- feat: add custom error messages ([395fb31](https://github.com/moostjs/atscript/commit/395fb31))

## <small>0.1.6 (2026-02-16)</small>

- chore: update snapshots ([e1d853e](https://github.com/moostjs/atscript/commit/e1d853e))
- fix: improve dts, remove DataType ([8f128ae](https://github.com/moostjs/atscript/commit/8f128ae))
- fix: phantom type d.ts render ([ec30f53](https://github.com/moostjs/atscript/commit/ec30f53))

## <small>0.1.5 (2026-02-16)</small>

- feat(vscode): add semantic token to phantom types ([51c03ba](https://github.com/moostjs/atscript/commit/51c03ba))
- fix: add phantom to base types ([45b11c8](https://github.com/moostjs/atscript/commit/45b11c8))

## <small>0.1.4 (2026-02-16)</small>

- feat: add phantom primitive ([f5ea27a](https://github.com/moostjs/atscript/commit/f5ea27a))

## <small>0.1.3 (2026-02-15)</small>

- docs: update ([2cfab8b](https://github.com/moostjs/atscript/commit/2cfab8b))
- docs: update ([4158753](https://github.com/moostjs/atscript/commit/4158753))
- docs: update docs ([b3e108f](https://github.com/moostjs/atscript/commit/b3e108f))
- feat: add fromJsonSchema ([23751a9](https://github.com/moostjs/atscript/commit/23751a9))
- feat: add serializer ([01c168d](https://github.com/moostjs/atscript/commit/01c168d))

## <small>0.1.2 (2026-02-12)</small>

- docs: update ([521b26d](https://github.com/moostjs/atscript/commit/521b26d))
- docs: update vscode docs ([2b2b09b](https://github.com/moostjs/atscript/commit/2b2b09b))
- fix(core): fix annotate with intersection types ([2e06e7c](https://github.com/moostjs/atscript/commit/2e06e7c))
- fix(js): fix merging annotations logic ([a866bcc](https://github.com/moostjs/atscript/commit/a866bcc))
- fix(js): fix order of ad-hoc annotations ([6280e29](https://github.com/moostjs/atscript/commit/6280e29))
- fix(validator): fix generic generated types and typeguards ([f7abda8](https://github.com/moostjs/atscript/commit/f7abda8))
- fix(vscode): fix crashing LSP when config file is broken ([8a1d8f8](https://github.com/moostjs/atscript/commit/8a1d8f8))
- chore: update deps ([f284b06](https://github.com/moostjs/atscript/commit/f284b06))

## [0.1.1](https://github.com/moostjs/atscript/compare/v0.1.0...v0.1.1) (2026-02-10)

### Bug Fixes

- **typescript:** restore static class properties removed during ad-hoc refactor ([1962552](https://github.com/moostjs/atscript/commit/1962552847c9c3b80511c9ef47e85efde24c5b20))

# [0.1.0](https://github.com/moostjs/atscript/compare/v0.0.32...v0.1.0) (2026-02-10)

### Features

- add ad-hoc annotations ([8b74759](https://github.com/moostjs/atscript/commit/8b74759b0ebc344bd5f321086ddb97f8a91f6307))

## [0.0.32](https://github.com/moostjs/atscript/compare/v0.0.31...v0.0.32) (2026-02-02)

## [0.0.31](https://github.com/ts-anscript/anscript/compare/v0.0.30...v0.0.31) (2025-09-18)

### Features

- add llms to docs ([db58724](https://github.com/ts-anscript/anscript/commit/db5872431f13ee3f91d2f9be5d0f31e6b4c0505a))

## [0.0.30](https://github.com/ts-anscript/anscript/compare/v0.0.29...v0.0.30) (2025-09-18)

### Bug Fixes

- fix typo ([e3906ae](https://github.com/ts-anscript/anscript/commit/e3906ae1b41434969146fb64c5ab83594f2f9bc8))

## [0.0.29](https://github.com/ts-anscript/anscript/compare/v0.0.28...v0.0.29) (2025-08-23)

### Bug Fixes

- improve type def for wildcard props ([202e0f1](https://github.com/ts-anscript/anscript/commit/202e0f15250ca66282d1f748322055d5a10c7e01))

## [0.0.28](https://github.com/ts-anscript/anscript/compare/v0.0.27...v0.0.28) (2025-08-13)

### Features

- add json schema generator ([4ee167f](https://github.com/ts-anscript/anscript/commit/4ee167f28f1169bfcd607297ca7d21a66dc10cfc))

## [0.0.27](https://github.com/ts-anscript/anscript/compare/v0.0.26...v0.0.27) (2025-07-10)

### Bug Fixes

- **moost-mongo:** fix pages endpoing ([0eefba1](https://github.com/ts-anscript/anscript/commit/0eefba112cc1b72face7f73681cab86347290511))

## [0.0.26](https://github.com/ts-anscript/anscript/compare/v0.0.25...v0.0.26) (2025-07-10)

### Features

- **moost-mongo:** Add text search capabilities to AsMongoController ([436dda9](https://github.com/ts-anscript/anscript/commit/436dda9e9f8e25dc10c415324effee173cb8c58b))

## [0.0.25](https://github.com/ts-anscript/anscript/compare/v0.0.24...v0.0.25) (2025-07-04)

### Bug Fixes

- add new lines ([f610b66](https://github.com/ts-anscript/anscript/commit/f610b6664fad71d0ac74d07558b6580c9aeeb8c5))

## [0.0.24](https://github.com/ts-anscript/anscript/compare/v0.0.23...v0.0.24) (2025-07-04)

### Bug Fixes

- **typescript:** add eslint-disable ([280887d](https://github.com/ts-anscript/anscript/commit/280887d0c73d7ed9addd1f5b3f356a77f53570d2))

## [0.0.23](https://github.com/ts-anscript/anscript/compare/v0.0.22...v0.0.23) (2025-07-04)

### Bug Fixes

- **mongo:** flatten arrays in asCollection ([153fcc3](https://github.com/ts-anscript/anscript/commit/153fcc3ca696ab6825e0596eb294799b1efee42f))

## [0.0.22](https://github.com/ts-anscript/anscript/compare/v0.0.21...v0.0.22) (2025-07-01)

### Bug Fixes

- **moost-mongo:** add transfromFilter calls to every relevant method ([98f11ee](https://github.com/ts-anscript/anscript/commit/98f11ee63e7f0cffeb039b5925801fc9ce69292f))

## [0.0.21](https://github.com/ts-anscript/anscript/compare/v0.0.20...v0.0.21) (2025-06-30)

### Features

- **moost-mongo:** add $search support ([577586b](https://github.com/ts-anscript/anscript/commit/577586b262bb1f25c273d342d85d035e53f24c4b))

## [0.0.20](https://github.com/ts-anscript/anscript/compare/v0.0.19...v0.0.20) (2025-06-29)

### Bug Fixes

- **moost-mongo:** improve types ([ed87067](https://github.com/ts-anscript/anscript/commit/ed87067f9de3623650fa0bb773404a7b548dc916))

## [0.0.19](https://github.com/ts-anscript/anscript/compare/v0.0.18...v0.0.19) (2025-06-26)

### Features

- **moost-mongo:** add InjectCollection resolver ([19c9778](https://github.com/ts-anscript/anscript/commit/19c9778e2e6d1ccea8a46d4187d2557640391656))

## [0.0.18](https://github.com/ts-anscript/anscript/compare/v0.0.17...v0.0.18) (2025-06-26)

### Bug Fixes

- **core:** fix number token ([dacd830](https://github.com/ts-anscript/anscript/commit/dacd8309051c2d5f3f33d569377dd617d6652064))
- **core:** fix number token ([bb77a34](https://github.com/ts-anscript/anscript/commit/bb77a347c0e588884f777eab289431b4ad18e040))
- fix peer deps ([4271aa3](https://github.com/ts-anscript/anscript/commit/4271aa3811e67cfd171a4508576f6c224815315e))
- minor fixes ([d6882c8](https://github.com/ts-anscript/anscript/commit/d6882c8ea7b93ed49fc398e746a7871698c4ddcc))
- **ts-gen:** add Partial to TValidatorOptions ([40d460f](https://github.com/ts-anscript/anscript/commit/40d460f357a49f52f06298545272c32504c8dd84))

### Features

- add mongo integrations ([24028f7](https://github.com/ts-anscript/anscript/commit/24028f73b594c13943ad4582bdffbb8fa891e69d))
- add moost validator ([1cb35b4](https://github.com/ts-anscript/anscript/commit/1cb35b4edec94276fc5dd097fb430e925ac0dfb1))
- **core:** add support for wildcards in props; add support of negative number consts ([ce69739](https://github.com/ts-anscript/anscript/commit/ce69739e76b42c7b6fd55d23255fad49c2228673))
- **mongo:** add duplicates validation for unique items arrays ([4b392cf](https://github.com/ts-anscript/anscript/commit/4b392cf052f235ba7d292f29c16a6504051e49d9))
- **mongo:** add patch arrays support ([2b2e383](https://github.com/ts-anscript/anscript/commit/2b2e383fa76a21c0abbe3f2cc5caa8830dcd205a))
- **ts:** add key wildcards validation support ([7607e91](https://github.com/ts-anscript/anscript/commit/7607e918c284d21158b7bcb24ea113cfc656e56c))
- **unplugin:** add error rendering and strict mode by default ([d49ee43](https://github.com/ts-anscript/anscript/commit/d49ee4302be70b9c00acfb0351c56859c3c73d4c))

## [0.0.17](https://github.com/ts-anscript/anscript/compare/v0.0.16...v0.0.17) (2025-05-19)

### Bug Fixes

- fix strings render; fix config load ([c356958](https://github.com/ts-anscript/anscript/commit/c356958cbabdbe16522cac218e074868b98757a5))
- **typescript:** fix type guard for validate method ([ee0b730](https://github.com/ts-anscript/anscript/commit/ee0b730d043fed50664ec0829c0fb29f1957327c))

### Features

- **mongo:** add array.key and patch.strategy annotations ([7f40a84](https://github.com/ts-anscript/anscript/commit/7f40a843499e7628dd452b46e84e58e800bd6c5f))
- **typescript:** add skipList option to validator ([8bf5a34](https://github.com/ts-anscript/anscript/commit/8bf5a343b28294110b6319eb22e1b729b9b2418b))

## [0.0.16](https://github.com/ts-anscript/anscript/compare/v0.0.15...v0.0.16) (2025-02-11)

### Features

- add generic type and type guard to Validator ([e29cd9e](https://github.com/ts-anscript/anscript/commit/e29cd9ee15ba66c5f419b8449788f9e1409931a5))

## [0.0.15](https://github.com/ts-anscript/anscript/compare/v0.0.1...v0.0.15) (2025-02-08)

### Bug Fixes

- fix load config ([247c3b5](https://github.com/ts-anscript/anscript/commit/247c3b53ac2681ca41ae9db607719f9e0902d077))

## [0.0.2](https://github.com/ts-anscript/anscript/compare/v0.0.1...v0.0.2) (2025-02-08)

### Bug Fixes

- fix load config ([247c3b5](https://github.com/ts-anscript/anscript/commit/247c3b53ac2681ca41ae9db607719f9e0902d077))

## [0.0.1](https://github.com/ts-anscript/anscript/compare/v0.0.11...v0.0.1) (2025-02-08)

### Features

- add unplugin; add more primitives; add expect annotations; add meta annotations ([09cdd5a](https://github.com/ts-anscript/anscript/commit/09cdd5ac94b9fdca6a0c0424a8b1f39bf978733b))

## [0.0.11](https://github.com/intertation/intertation/compare/v0.0.10...v0.0.11) (2025-02-06)

## [0.0.10](https://github.com/intertation/intertation/compare/v0.0.6...v0.0.10) (2025-02-06)

### Bug Fixes

- **config:** fix resolving config ([371f649](https://github.com/intertation/intertation/commit/371f6493d5f35da0df6d2ad8befb1157d75a48ac))

## [0.0.6](https://github.com/intertation/intertation/compare/v0.0.5...v0.0.6) (2025-02-06)

### Bug Fixes

- **vscode:** fix build ([a10db0c](https://github.com/intertation/intertation/commit/a10db0c98561eaae4d910181108f94e250d783db))

## [0.0.5](https://github.com/intertation/intertation/compare/v0.0.4...v0.0.5) (2025-02-06)

## [0.0.4](https://github.com/intertation/intertation/compare/v0.0.3...v0.0.4) (2025-02-06)

## [0.0.3](https://github.com/intertation/intertation/compare/v0.0.2...v0.0.3) (2025-02-06)

## 0.0.2 (2025-02-06)

### Bug Fixes

- config loading; add refs to as files; add static props ([263ed2d](https://github.com/intertation/intertation/commit/263ed2d1157d8572f1c61c255e60930e1f161f7e))
- fix structure ([128c1da](https://github.com/intertation/intertation/commit/128c1da72cf4bc9a68eed78f4bf437b5a1ce9aa7))
- fix structure props ([7151eb2](https://github.com/intertation/intertation/commit/7151eb21121a52c2d8925be06d9c30b4af828a62))
- import file completions ([8d022e1](https://github.com/intertation/intertation/commit/8d022e19591475279d9275b913f52c780cde3bd8))
- minor fixes ([429bb68](https://github.com/intertation/intertation/commit/429bb6870e14760ed7bd3b6e5ac84e576552c6a9))

### Features

- add annotations generation ([1dd6c10](https://github.com/intertation/intertation/commit/1dd6c100f035ec75a10dd52b03529597ba710e28))
- add annotations typegen ([d5c2366](https://github.com/intertation/intertation/commit/d5c2366510ab500f8e1570290dafb60cec59bc09))
- add chaining support ([7b49268](https://github.com/intertation/intertation/commit/7b4926802f25683891b78f41ca7ad52283411f65))
- add completion for imports ([f24ab96](https://github.com/intertation/intertation/commit/f24ab9688fc716d83de05d4304bd6000ad8e5003))
- add completions for declarations and add imports ([f659b73](https://github.com/intertation/intertation/commit/f659b73171ef440e5c638deb59abeb944037a05f))
- add config file watch; render annotations value according specs ([763d512](https://github.com/intertation/intertation/commit/763d51248a3ca351765114d66612620f39959c6d))
- add config file; add annotations completions ([93c99af](https://github.com/intertation/intertation/commit/93c99af10f4297fd4e5d655906f0e6a659b01f0c))
- add file folding and icon ([7fda581](https://github.com/intertation/intertation/commit/7fda58161f0050f81969dc844605c568e9197040))
- add goto definition ([bef1edb](https://github.com/intertation/intertation/commit/bef1edbd6f7fda3fab6faac2e517436ba6560b10))
- add groups support ([8ca3adc](https://github.com/intertation/intertation/commit/8ca3adcbd4587bf99a570f2089795569e6dbcc93))
- add imports and diagnostics ([ea57e50](https://github.com/intertation/intertation/commit/ea57e508a84fba33f3d7f1565d959de6b262e723))
- add imports; add checks ([024dede](https://github.com/intertation/intertation/commit/024dede3b271c0f495623f6ef234ef8a438a9fdb))
- add limt logic to validator ([5d307e5](https://github.com/intertation/intertation/commit/5d307e54fbf0e565abb8fb6f57d58edf05e042e8))
- add partial options to validator ([0dfe0c6](https://github.com/intertation/intertation/commit/0dfe0c6f887ce7652309c76332659b1e5296e866))
- add primitive extensions ([80ee968](https://github.com/intertation/intertation/commit/80ee968df31e87db0c338a80582473b393eb5678))
- add props chaining ([21b1b0c](https://github.com/intertation/intertation/commit/21b1b0c960ad1a717ed0493f1d221ef414239481))
- add rename capability ([cc6bb21](https://github.com/intertation/intertation/commit/cc6bb21e26b7865bd76115e494afc264b5d121d4))
- add ts codegen ([4b786f1](https://github.com/intertation/intertation/commit/4b786f131560a8f199526a9d66748d25760e68fb))
- add validator ([73a4b85](https://github.com/intertation/intertation/commit/73a4b850f422fd0d0d8a43654e3adc099631e86a))
- create ts plugin ([4175886](https://github.com/intertation/intertation/commit/4175886cc5cd9d30edd9ecee444c42e90c4cd4a6))
- **mongo:** add mongo plugin ([df2411e](https://github.com/intertation/intertation/commit/df2411e8ac62e1fbbc6290e1350db9131459065e))
- shift merging of intersections to document class ([e9bd0da](https://github.com/intertation/intertation/commit/e9bd0dadb7b6da7dbea4abb3d3ffa10aede16ffd))
- ts plugin ([ce8a487](https://github.com/intertation/intertation/commit/ce8a487b823394a8dcb336190df653ed50bcff56))
