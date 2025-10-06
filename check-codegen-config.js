const fs = require('fs');
const path = require('path');

function checkCodegenConfig() {
  let config;
  try {
    config = require('./react-native.config.js');
  } catch (err) {
    console.error(
      '[check-codegen-config] ❌ Failed to load react-native.config.js',
    );
    console.error(err);
    process.exit(1);
  }

  if (!config.codegenConfig || !config.codegenConfig.libraries) {
    console.error(
      '[check-codegen-config] ❌ Missing codegenConfig.libraries in react-native.config.js',
    );
    process.exit(1);
  }

  let hasError = false;

  config.codegenConfig.libraries.forEach((lib, idx) => {
    console.log(
      `\n[check-codegen-config] Checking library #${idx + 1}: ${lib.name}`,
    );

    if (typeof lib.jsSrcsDir !== 'string') {
      console.error(
        ` ❌ jsSrcsDir is not a string (got: ${typeof lib.jsSrcsDir})`,
      );
      hasError = true;
      return;
    }

    const absPath = path.resolve(__dirname, lib.jsSrcsDir);
    if (!fs.existsSync(absPath)) {
      console.error(` ❌ Path does not exist: ${absPath}`);
      hasError = true;
      return;
    }

    console.log(` ✅ jsSrcsDir OK: ${absPath}`);
  });

  if (hasError) {
    console.error(
      '\n[check-codegen-config] ❌ Errors found. Fix paths before running codegen.',
    );
    process.exit(1);
  } else {
    console.log('\n[check-codegen-config] ✅ All libraries look good!');
  }
}

checkCodegenConfig();
