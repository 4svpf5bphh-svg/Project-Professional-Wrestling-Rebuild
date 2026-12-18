#!/usr/bin/env bash
# Compare two silent, two-second 720p pushes from the same source. Do not ship the clips.
set -eu
for format in mp4 webm; do
 if [ "$format" = mp4 ]; then
  flags=(-c:v libx264 -preset medium -crf 22 -movflags faststart)
 else
  flags=(-c:v libvpx-vp9 -b:v 0 -crf 30 -row-mt 1 -speed 4)
 fi
 ffmpeg -loglevel error -y -i dist/render/reference2.png -vf "zoompan=z='1+on*0.001':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=48:s=1280x720:fps=24,format=yuv420p" -threads 3 -an "${flags[@]}" dist/trial.$format
 ffprobe -loglevel error -show_entries format=duration,size -show_entries stream=codec_name,avg_frame_rate,width,height dist/trial.$format
done
