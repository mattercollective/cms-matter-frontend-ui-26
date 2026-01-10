import { ChevronDown, BookOpen, Play, PlayCircle } from "lucide-react";
import { useState, useRef } from "react";

export default function Help() {
  const [openSections, setOpenSections] = useState<string[]>(["getting-started", "faqs", "intro"]);
  const [selectedVideo, setSelectedVideo] = useState(0);
  const [hasUserSelectedVideo, setHasUserSelectedVideo] = useState(false);
  const [showPlayOverlay, setShowPlayOverlay] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  const toggleSection = (section: string) => {
    setOpenSections((prev) =>
      prev.includes(section)
        ? prev.filter((s) => s !== section)
        : [...prev, section]
    );
  };

  const handleVideoSelect = (index: number) => {
    setSelectedVideo(index);
    setHasUserSelectedVideo(true);
    setShowPlayOverlay(false);
  };

  const handlePlayOverlayClick = () => {
    setShowPlayOverlay(false);
    setHasUserSelectedVideo(true);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play();
    }
  };

  const videos = [
    { id: 1, title: "Uploading a Video", file: "1_upload_video.m4v", description: "Learn how to upload videos to your content library" },
    { id: 2, title: "Creating an Audio Video", file: "2_create_audio_video.m4v", description: "Create audio videos from images/video clips and sound files" },
    { id: 3, title: "Delivering a Video to YouTube", file: "3_video_delivery_to_youtube.m4v", description: "Deliver your content to YouTube with ease" },
    { id: 4, title: "Monitoring a YouTube Delivery", file: "4_monitoring_delivery.m4v", description: "Track your delivery status and progress" },
    { id: 5, title: "Editing an Existing YouTube Delivery", file: "5_edit_release.m4v", description: "Update and manage your YouTube releases" },
    { id: 6, title: "Taking down an Existing YouTube Delivery", file: "6_takedown.m4v", description: "Remove content from YouTube when needed" },
    { id: 7, title: "Viewing Your Accessible Channels", file: "7_channels.m4v", description: "Manage your YouTube channels effectively" },
  ];

  return (
    <div className="space-y-6 px-6 md:px-12 py-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-600 ring-1 ring-blue-200 grid place-items-center dark:bg-blue-600/20 dark:text-blue-300 dark:ring-blue-500/30">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
            Help & FAQs
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Find guides, tutorials, and answers to common questions about using the Matter CMS.
          </p>
        </div>
      </div>

      {/* Getting Started Video Section */}
      <div className="rounded-2xl border border-slate-200 bg-black shadow-2xl dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-700/50 bg-gradient-to-r from-slate-900 to-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white grid place-items-center shadow-lg">
              <Play className="h-5 w-5 ml-0.5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                Getting Started
              </h2>
              <p className="text-xs text-slate-400">
                Watch these quick tutorials to master the Matter CMS
              </p>
            </div>
          </div>
        </div>
        
        <div className="p-0 bg-gradient-to-br from-slate-950 to-black">
          {/* Theater Layout */}
          <div className="flex flex-col lg:flex-row gap-0">
            {/* Main Video Player - Theater Screen */}
            <div className="flex-1 bg-black p-6 lg:p-8">
              <div className="rounded-xl overflow-hidden shadow-2xl ring-1 ring-slate-700/50 bg-slate-900">
                <div className="relative">
                  <video
                    ref={videoRef}
                    key={videos[selectedVideo].file}
                    controls
                    autoPlay={hasUserSelectedVideo}
                    className="w-full aspect-video object-contain bg-black"
                    preload="metadata"
                    onPlay={() => setShowPlayOverlay(false)}
                  >
                    <source src={`/${videos[selectedVideo].file}${!hasUserSelectedVideo ? '#t=0.5' : ''}`} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                  {showPlayOverlay && (
                    <div 
                      className="absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-center justify-center cursor-pointer group"
                      onClick={handlePlayOverlayClick}
                    >
                      <div className="h-24 w-24 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white grid place-items-center shadow-2xl ring-4 ring-white/20 group-hover:scale-110 group-hover:from-blue-600 group-hover:to-indigo-700 transition-all duration-300">
                        <Play className="h-12 w-12 ml-1.5" fill="currentColor" />
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border-t border-slate-700/50">
                  <div className="flex items-start gap-2 mb-2">
                    <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-sm font-bold grid place-items-center shadow-md flex-shrink-0">
                      {videos[selectedVideo].id}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-white mb-1">
                        {videos[selectedVideo].title}
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        {videos[selectedVideo].description}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Playlist Sidebar */}
            <div className="lg:w-[380px] bg-gradient-to-br from-slate-900 to-slate-950 border-l border-slate-700/30">
              <div className="p-5 border-b border-slate-700/50">
                <div className="flex items-center gap-2 mb-1">
                  <PlayCircle className="h-5 w-5 text-blue-400" />
                  <h3 className="text-sm font-bold text-white uppercase tracking-wide">
                    Tutorial Playlist
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  {videos.length} videos
                </p>
              </div>
              <div className="overflow-y-auto max-h-[600px] custom-scrollbar">
                {videos.map((video, index) => (
                  <button
                    key={video.id}
                    onClick={() => handleVideoSelect(index)}
                    className={`w-full text-left p-4 border-b border-slate-700/30 transition-all duration-200 ${
                      selectedVideo === index
                        ? 'bg-gradient-to-r from-blue-600/20 to-indigo-600/20 border-l-4 border-l-blue-500'
                        : 'hover:bg-slate-800/50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="relative flex-shrink-0">
                        <div className="w-28 aspect-video rounded-lg overflow-hidden bg-slate-800 ring-1 ring-slate-700">
                          <video
                            className="w-full h-full object-cover"
                            preload="metadata"
                          >
                            <source src={`/${video.file}#t=0.5`} type="video/mp4" />
                          </video>
                        </div>
                        {selectedVideo === index && (
                          <div className="absolute inset-0 bg-blue-500/20 rounded-lg flex items-center justify-center">
                            <div className="h-8 w-8 rounded-full bg-blue-500 text-white grid place-items-center shadow-lg">
                              <Play className="h-4 w-4 ml-0.5" fill="currentColor" />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2 mb-1">
                          <span className={`text-xs font-bold flex-shrink-0 ${
                            selectedVideo === index ? 'text-blue-400' : 'text-slate-500'
                          }`}>
                            {video.id}.
                          </span>
                          <h4 className={`text-sm font-semibold leading-snug line-clamp-2 ${
                            selectedVideo === index ? 'text-white' : 'text-slate-300'
                          }`}>
                            {video.title}
                          </h4>
                        </div>
                        <p className={`text-xs leading-relaxed line-clamp-2 ${
                          selectedVideo === index ? 'text-slate-400' : 'text-slate-500'
                        }`}>
                          {video.description}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Accordions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Getting Started */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800">
            <button
              onClick={() => toggleSection("getting-started")}
              className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                How-To's
              </h2>
              <ChevronDown
                className={`h-5 w-5 text-slate-500 transition-transform ${
                  openSections.includes("getting-started") ? "rotate-180" : ""
                }`}
              />
            </button>
            {openSections.includes("getting-started") && (
            <div className="px-6 pb-4 space-y-2">
              {/* Sub-section: Introduction */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("intro")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("intro") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Introduction to the Matter CMS
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("intro") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("intro") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <div className="text-base text-slate-700 dark:text-slate-300 space-y-3 leading-relaxed">
                      <p>The Matter CMS is your enterprise-grade solution for video asset distribution and rights management on YouTube.</p>
                      <p>Our platform allows content owners and media companies to seamlessly upload, configure, and deliver their video library for immediate release across the YouTube ecosystem.</p>
                      <p>The Matter CMS specializes in robust integration with YouTube Content ID, ensuring intellectual property protection for your content while maximizing your revenue potential by generating and collecting royalties at the monetization rates.</p>
                      <p>The Matter CMS transforms your video catalog into a highly protected and profitable digital asset.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-section: Content Library */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("content-library")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("content-library") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Uploading a video to your Content Library
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("content-library") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("content-library") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>Navigate to your Content Library in the side menu</li>
                    </ol>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={2}>
                      <li>Click the Upload Video button</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/upload2.png" 
                        alt="Upload Video button"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={3}>
                      <li>Choose the video you wish to upload</li>
                      <li>Wait for the video to finish uploading</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/upload3.png" 
                        alt="Video uploading progress"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={5}>
                      <li>(Optional) Click Rename on the video to easily identify it</li>
                    </ol>
                    <div className="mt-3 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 dark:bg-blue-900/20 dark:border-blue-800">
                      <p className="text-xs text-blue-800 dark:text-blue-300">
                        <strong>FYI:</strong> Uploading a video to your Content Library <em>does not</em> deliver it to YouTube. You must explicitly deliver it to YouTube in a separate step.
                      </p>
                    </div>
                    <div className="mt-3 space-y-3">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img 
                          src="/upload4.png" 
                          alt="Deliver button in Content Library"
                          className="w-full"
                        />
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img 
                          src="/upload5.png" 
                          alt="YouTube Deliveries page"
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-section: Creating an audio video */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("create-audio-video")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("create-audio-video") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Creating an audio video in your Content Library
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("create-audio-video") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("create-audio-video") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>Navigate to your Content Library the side menu</li>
                      <li>Click the Create Audio Video button</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img src="/av1.png" alt="Create Audio Video button" className="w-full" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={3}>
                      <li>Click and select a visual component.</li>
                    </ol>
                    <div className="my-3 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 dark:bg-blue-900/20 dark:border-blue-800">
                      <p className="text-xs text-blue-800 dark:text-blue-300">
                        <strong>FYI:</strong> This can be either an image file or a video clip file. The video clip will have its existing audio removed and loop for the duration of the added audio file if video file is shorter than the song itself.
                      </p>
                    </div>
                    <div className="my-3 space-y-3">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img src="/av2.png" alt="Select visual component" className="w-full" />
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img src="/av3.png" alt="Visual component selection" className="w-full" />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={4}>
                      <li>Click and select an audio component</li>
                    </ol>
                    <div className="my-3 space-y-3">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img src="/av4.png" alt="Select audio component" className="w-full" />
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img src="/av5.png" alt="Audio component selection" className="w-full" />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={5}>
                      <li>Once both are done uploading, click Create</li>
                      <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img src="/av6.png" alt="Audio video creation" className="w-full" />
                      </div>
                      <li>Wait for the audio video to be created.</li>
                    </ol>
                    <div className="mt-3 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 dark:bg-blue-900/20 dark:border-blue-800">
                      <p className="text-xs text-blue-800 dark:text-blue-300">
                        <strong>FYI:</strong> There is currently no way to monitor the progress of an audio video's creation due to its resource-intensive nature and variable encoding time. It can take anywhere from 15 minutes to two hours depending on the quality and size of the supplied audio and visual components.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-section: First Delivery */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("first-delivery")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("first-delivery") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Creating your first delivery to YouTube
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("first-delivery") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("first-delivery") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>Navigate to the YouTube Deliveries page</li>
                    </ol>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={2}>
                      <li>Click the New Delivery button</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery2.png" 
                        alt="New Delivery button"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={3}>
                      <li>Select the video you want to deliver to YouTube</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery3.png" 
                        alt="Select video to deliver"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={4}>
                      <li>Select if you want to deliver it as a Web Video or as a Music Video</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery4.png" 
                        alt="Select delivery type"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={5}>
                      <li>Select if you want to deliver it to YouTube + Content ID, to Content ID Only, or to YouTube Only</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery5.png" 
                        alt="Select delivery method"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={6}>
                      <li>Select the channel you want to associate with the video delivery</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery6.png" 
                        alt="Select channel"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={7}>
                      <li>Fill out the metadata</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/delivery7.png" 
                        alt="Fill out metadata form"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={8}>
                      <li>Click "Deliver" and confirm after double-checking the inputted metadata</li>
                    </ol>
                    <div className="my-3 space-y-3">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img 
                          src="/delivery9.png" 
                          alt="Deliver button"
                          className="w-full"
                        />
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img 
                          src="/delivery8.png" 
                          alt="Confirm delivery dialog"
                          className="w-full"
                        />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={9}>
                      <li>Monitor the delivery</li>
                    </ol>
                  </div>
                )}
              </div>

              {/* Sub-section: Monitoring Delivery */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("monitoring-delivery")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("monitoring-delivery") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Monitoring your delivery to YouTube
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("monitoring-delivery") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("monitoring-delivery") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>Navigate to the YouTube Deliveries page</li>
                    </ol>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={2}>
                      <li>Examine the "Sent" column</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/monitor1.png" 
                        alt="Sent column showing delivery status"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={3}>
                      <li>View the YouTube IDs that YouTube assigns to your video and/or asset in the corresponding column</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/monitor2.png" 
                        alt="YouTube IDs column"
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Sub-section: Updating Delivery */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("updating-delivery")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("updating-delivery") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Updating your delivery to YouTube
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("updating-delivery") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("updating-delivery") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>Navigate to the YouTube Deliveries page</li>
                    </ol>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={2}>
                      <li>Locate the row of the delivery that you want to update and click "Edit"</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/update1.png" 
                        alt="Edit button on delivery row"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={3}>
                      <li>Fill out the metadata</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/update2.png" 
                        alt="Update metadata form"
                        className="w-full"
                      />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={4}>
                      <li>Click "Deliver" and confirm after double-checking the inputted metadata</li>
                    </ol>
                    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <img 
                        src="/update3.png" 
                        alt="Deliver and confirm update"
                        className="w-full"
                      />
                    </div>
                    <div className="my-3 space-y-3">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <img 
                          src="/update4.png" 
                          alt="Update confirmation"
                          className="w-full"
                        />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed" start={5}>
                      <li>Monitor the delivery</li>
                    </ol>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>
        </div>

        {/* FAQs */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800">
            <button
              onClick={() => toggleSection("faqs")}
              className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                FAQs
              </h2>
              <ChevronDown
                className={`h-5 w-5 text-slate-500 transition-transform ${
                  openSections.includes("faqs") ? "rotate-180" : ""
                }`}
              />
            </button>
            {openSections.includes("faqs") && (
            <div className="px-6 pb-4 space-y-2">
              {/* Sub-section: Upload to YouTube */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("upload-to-youtube")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("upload-to-youtube") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Will uploading a video to my Content Library send it to YouTube?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("upload-to-youtube") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("upload-to-youtube") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      No, this just uploads the video to Matter's own system. You must deliver the video to YouTube explicitly in a separate step. This configuration also helps in case YouTube rejects your video, metadata, or if a technical issue occurs. You won't have to completely re-upload your video to Matter's systems to fix whatever went wrong.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Delivery Statuses */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("delivery-statuses")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("delivery-statuses") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    What are the different possible statuses for a video delivery?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("delivery-statuses") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("delivery-statuses") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <ul className="space-y-2 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      <li>
                        <strong>"Pending"</strong> - Waiting to queue the video delivery
                      </li>
                      <li>
                        <strong>"Queued"</strong> - Delivery successfully sent to the task queue and is waiting to be delivered
                      </li>
                      <li>
                        <strong>"Delivering"</strong> - The video and metadata package are currently being sent to YouTube
                      </li>
                      <li>
                        <strong>"Delivered"</strong> - The video and metadata package have successfully been sent to YouTube and are being ingested by YouTube's systems
                      </li>
                      <li>
                        <strong>"Success"</strong> - The video and its metadata were successfully ingested by YouTube
                      </li>
                      <li>
                        <strong>"Error"</strong> - A technical error occurred while delivering the video and/or its metadata package to YouTube. Reach out to your partner manager for more help to diagnose what went wrong.
                      </li>
                      <li>
                        <strong>"Failure"</strong> - YouTube rejected the supplied video and/or metadata for some reason. This status will be accompanied by a message letting you know what went wrong so you can fix it.
                      </li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Sub-section: Delivery Time */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("delivery-time")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("delivery-time") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Why is my video taking so long to deliver?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("delivery-time") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("delivery-time") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      The file size of some videos can make the delivery process run for a long time. Due to technical details of how YouTube accepts deliveries, we can only deliver videos so fast. For this reason, each delivery row on your YouTube Deliveries page shows the file size of the delivered video and the estimated total time the delivery is expected to take. This way, you can have some sort of expectancy of when the video will be delivered.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Editing Delivery Type */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("edit-delivery-type")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("edit-delivery-type") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    If I update/edit a delivery, can I change the type (Music Video, Web Video, Content ID, YouTube) or the channel that it's associated with?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("edit-delivery-type") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("edit-delivery-type") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      No, once the video type details, like whether it's a Music Video or Web Video or delivered to Content ID or YouTube, are set, they cannot be changed on an updated delivery. Once the metadata items shown after clicking the "Edit" button are allowed to be changed.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Rename Video */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("rename-video")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("rename-video") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Why should I rename my video on the Content Library page?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("rename-video") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("rename-video") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      This is purely for your own convenience within the Matter CMS. The name helps the video be more searchable, recognizable, or trackable if there are different versions.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Video Preview */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("video-preview")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("video-preview") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Why is a preview for my video not available on the Content Library page?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("video-preview") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("video-preview") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      Some video codecs (i.e. Apple ProRes) are proprietary and protected by the company that created them. The codecs are therefore restricted from being played in some browsers (apart from encoding them with a different codec) due to licensing constraints placed by the company.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Takedown */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("takedown")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("takedown") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    What does a Takedown do for my video release at YouTube?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("takedown") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("takedown") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      A Takedown removes the ownership of any YouTube asset that was created via your delivery so that it's no longer active, and it sets your video to "Unlisted" on YouTube so that it's not available any more.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Add Channel */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("add-channel")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("add-channel") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    How do I add a YouTube channel that I can deliver to?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("add-channel") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("add-channel") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      Your Matter partner manager must give you access to channels. You can see the ones you have the ability to deliver to on the Channels page. Reach out to your Matter partner manager to get a channel added to your account.
                    </p>
                  </div>
                )}
              </div>

              {/* Sub-section: Audio Video Creation Time */}
              <div className="border-l-2 border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => toggleSection("audio-video-time")}
                  className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded"
                >
                  <span className={`text-base font-medium ${
                    openSections.includes("audio-video-time") 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-slate-700 dark:text-slate-300"
                  }`}>
                    Why is my audio video taking so long to create?
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      openSections.includes("audio-video-time") ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openSections.includes("audio-video-time") && (
                  <div className="px-4 pb-3 pt-1 ml-4 bg-slate-50 dark:bg-slate-800/30 rounded-lg">
                    <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                      Creating a video is a resource-intensive process and moreso when its components are large files. Due to this and variable encoding time for the videos, there is not a way currently to monitor its process. Rest assured, it will appear in your Content Library wihtin a reasonable amount of time based on the file sizes of the visual and audio components you selected. If more than 2 hours have passed and you believe there has been an error, reach out to your partner manager.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
      {/* Close grid */}
    </div>
  );
}
