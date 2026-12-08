"""Zip a folder the plain way: deflate, file entries only, sizes in the local headers, names in sorted order."""
import os
import sys
import zipfile

src, out = sys.argv[1], sys.argv[2]
names = sorted(
    os.path.relpath(os.path.join(root, f), src).replace(os.sep, '/')
    for root, _, files in os.walk(src)
    for f in files
)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name in names:
        z.write(os.path.join(src, name), name)
print(len(names), 'files ->', out)
