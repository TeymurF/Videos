"""The plug close-up (scene 6b): plug2x.png, the painting at 2x. It is laid over the rendered plug at the end of the
casing scene (src/sc5.js), so nothing is cut out of it."""
from common import load, up, save

save('src/assets/plug2x.png', up(load('plug')))
print('plug ok')
