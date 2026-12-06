# FREYA public Lab v59

This is the verified public deployment mirror, including the R05 requirement/issue/trade crosswalk, labeled assemblies and engineering downloads, the Version A evidence-gate exercises, and the revised animation. Version B is unchanged by the alignment work; neither CAD nor synthetic outputs qualify flight hardware.

This release is stored as a checked delta against the existing v47 archive in this repository. From a normal clone, run with Python 3.12+:

```sh
python releases/public-v59/assemble.py /path/to/empty/freya-v59
```

The script verifies both archives, applies additions, replacements and deletions, and checks every resulting file against the v59 SHA-256 inventory. The output `dist/` is the complete static Lab. The alignment overlay sources accompany the mirror. [Live Lab](https://freya-mars-mission-lab.tallman-equi-9130.chatgpt.site/).
