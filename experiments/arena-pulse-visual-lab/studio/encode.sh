#!/bin/sh
set -eu
test "$(find cut -name '*.png' | wc -l)" = 192
ffmpeg -loglevel error -y -framerate 24 -i cut/%03d.png -vcodec libx264 -preset medium -threads 4 -crf 17 -pix_fmt yuv420p -movflags +faststart -an renders/Intro.mp4
ffmpeg -loglevel error -y -framerate 24 -i cut/%03d.png -vcodec libx264 -preset medium -threads 3 -crf 21 -pix_fmt yuv420p -movflags +faststart -an preview/public/media/intro.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,r_frame_rate -of json preview/public/media/intro.mp4
