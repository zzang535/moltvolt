const fs = require('fs');
const { execSync } = require('child_process');

// SVG to PNG conversion using sharp (requires: npm install sharp)
async function generateIcons() {
  try {
    const sharp = require('sharp');
    const svgBuffer = fs.readFileSync('./src/app/icon.svg');

    // Generate icon.png (32x32 for favicon)
    await sharp(svgBuffer)
      .resize(32, 32)
      .png()
      .toFile('./src/app/icon.png');

    console.log('✅ icon.png (32x32) generated');

    // Generate apple-icon.png (180x180 for iOS)
    await sharp(svgBuffer)
      .resize(180, 180)
      .png()
      .toFile('./src/app/apple-icon.png');

    console.log('✅ apple-icon.png (180x180) generated');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Install sharp first: npm install sharp');
  }
}

generateIcons();
