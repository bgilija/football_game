const [command, milestone] = process.argv.slice(2);
console.error(`"npm run ${command}" is added in milestone ${milestone}. See docs/PROGRESS.md.`);
process.exit(1);
