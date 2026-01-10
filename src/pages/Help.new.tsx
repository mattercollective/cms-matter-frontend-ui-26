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
    <div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
            <span className="text-orange-600">HELP</span> & FAQS
          </h1>
          <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
            Find guides, tutorials, and answers to common questions about using the Matter CMS
          </p>
        </div>
      </div>

      {/* Getting Started Video Section */}
      <div className="mb-12 border border-zinc-800 bg-black">
        <div className="px-6 py-4 border-b border-zinc-800 bg-zinc-900/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className="h-8 w-8 bg-orange-600 grid place-items-center text-black">
               <Play className="h-4 w-4 ml-0.5 fill-current" />
             </div>
             <div>
               <h2 className="text-sm font-bold uppercase text-white tracking-wide">
                 Getting Started
               </h2>
               <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                 Watch these quick tutorials to master the Matter CMS
               </p>
             </div>
          </div>
        </div>
        
        <div className="flex flex-col lg:flex-row h-auto lg:h-[500px]">
           {/* Main Video Player */}
           <div className="flex-1 bg-black relative flex items-center justify-center p-4 lg:p-0 lg:border-r border-zinc-800">
              <div className="relative w-full max-w-4xl aspect-video bg-black">
                  <video
                    ref={videoRef}
                    key={videos[selectedVideo].file}
                    controls
                    autoPlay={hasUserSelectedVideo}
                    className="w-full h-full object-contain bg-black"
                    preload="metadata"
                    onPlay={() => setShowPlayOverlay(false)}
                  >
                    <source src={`/${videos[selectedVideo].file}${!hasUserSelectedVideo ? '#t=0.5' : ''}`} type="video/mp4" />
                    Your browser does not support the video tag.
                  </video>
                  {showPlayOverlay && (
                    <div 
                      className="absolute inset-0 bg-black/60 flex items-center justify-center cursor-pointer group"
                      onClick={handlePlayOverlayClick}
                    >
                      <div className="h-20 w-20 bg-orange-600 text-black grid place-items-center rounded-full group-hover:scale-110 transition-transform duration-300">
                        <Play className="h-10 w-10 ml-1.5 fill-current" />
                      </div>
                    </div>
                  )}
              </div>
              
              {/* Overlay Info (Optional, can keep minimal) */}
              {showPlayOverlay && ( 
                <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black to-transparent pointer-events-none">
                   <div className="flex items-center gap-3">
                      <span className="h-6 w-6 grid place-items-center bg-zinc-800 text-white text-xs font-bold font-mono">
                        {videos[selectedVideo].id}
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-white uppercase tracking-tight">{videos[selectedVideo].title}</h3>
                        <p className="text-xs text-zinc-400">{videos[selectedVideo].description}</p>
                      </div>
                   </div>
                </div>
              )}
           </div>

           {/* Playlist Sidebar */}
           <div className="lg:w-[350px] bg-zinc-950 flex flex-col border-t lg:border-t-0 border-zinc-800">
              <div className="p-4 border-b border-zinc-800 sticky top-0 bg-zinc-950 z-10">
                 <div className="flex items-center gap-2 mb-1">
                    <PlayCircle className="h-4 w-4 text-orange-600" />
                    <h3 className="text-[10px] font-bold text-white uppercase tracking-widest">
                       Tutorial Playlist
                    </h3>
                 </div>
                 <p className="text-[10px] font-mono text-zinc-600 uppercase">
                    {videos.length} videos
                 </p>
              </div>
              <div className="overflow-y-auto flex-1 custom-scrollbar">
                 {videos.map((video, index) => (
                    <button
                       key={video.id}
                       onClick={() => handleVideoSelect(index)}
                       className={`w-full text-left p-4 border-b border-zinc-900 transition-colors duration-200 group ${
                          selectedVideo === index
                             ? 'bg-zinc-900 border-l-2 border-l-orange-600'
                             : 'hover:bg-zinc-900 border-l-2 border-l-transparent'
                       }`}
                    >
                       <div className="flex gap-3">
                          <div className={`text-[10px] font-mono mt-0.5 ${selectedVideo === index ? 'text-orange-500' : 'text-zinc-600'}`}>
                             {String(video.id).padStart(2, '0')}
                          </div>
                          <div>
                             <h4 className={`text-xs font-bold uppercase tracking-wide leading-snug mb-1 ${
                                selectedVideo === index ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-200'
                             }`}>
                                {video.title}
                             </h4>
                             <p className="text-[10px] text-zinc-600 line-clamp-2">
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

      {/* Accordions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* HOW TO'S COLUMN */}
        <div className="flex flex-col gap-4">
          <div className="mb-2 pb-2 border-b border-zinc-800">
             <h2 className="text-lg font-bold text-white uppercase tracking-tight flex items-center justify-between">
                <span>How-To's</span>
                <ChevronDown className={`h-5 w-5 text-zinc-600 transition-transform ${openSections.includes("getting-started") ? "rotate-180" : ""}`} onClick={() => toggleSection("getting-started")} />
             </h2>
          </div>
          
          {openSections.includes("getting-started") && (
            <div className="space-y-4">
              
              {/* Intro */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("intro")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("intro") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Introduction to the Matter CMS
                  </span>
                  <ChevronDown className={`h-4 w-4 ${openSections.includes("intro") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("intro") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                    <div className="text-sm text-zinc-400 space-y-3 leading-relaxed">
                      <p>The Matter CMS is your enterprise-grade solution for video asset distribution and rights management on YouTube.</p>
                      <p>Our platform allows content owners and media companies to seamlessly upload, configure, and deliver their video library for immediate release across the YouTube ecosystem.</p>
                      <p>The Matter CMS specializes in robust integration with YouTube Content ID, ensuring intellectual property protection for your content while maximizing your revenue potential by generating and collecting royalties at the monetization rates.</p>
                      <p>The Matter CMS transforms your video catalog into a highly protected and profitable digital asset.</p>
                    </div>
                  </div>
                )}
              </div>

               {/* Content Library */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("content-library")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("content-library") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Uploading a video to your Content Library
                  </span>
                  <ChevronDown className={`h-4 w-4 ${openSections.includes("content-library") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("content-library") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600">
                      <li>Navigate to your Content Library in the side menu</li>
                    </ol>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={2}>
                      <li>Click the <span className="text-white font-bold text-[10px] uppercase tracking-wider bg-zinc-800 px-1 py-0.5 rounded-sm">Upload Video</span> button</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/upload2.png" alt="Upload Video button" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={3}>
                      <li>Choose the video you wish to upload</li>
                      <li>Wait for the video to finish uploading</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/upload3.png" alt="Video uploading progress" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={5}>
                      <li>(Optional) Click Rename on the video to easily identify it</li>
                    </ol>
                    <div className="mt-4 p-4 border border-orange-900/30 bg-orange-900/10">
                      <p className="text-xs text-orange-400">
                        <strong className="text-orange-500 uppercase tracking-wider">FYI:</strong> Uploading a video to your Content Library <em>does not</em> deliver it to YouTube. You must explicitly deliver it to YouTube in a separate step.
                      </p>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Create Audio Video */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("create-audio-video")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("create-audio-video") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Creating an audio video in your Content Library
                  </span>
                  <ChevronDown className={`h-4 w-4 ${openSections.includes("create-audio-video") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("create-audio-video") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600">
                      <li>Navigate to your Content Library the side menu</li>
                      <li>Click the <span className="text-white font-bold text-[10px] uppercase tracking-wider bg-zinc-800 px-1 py-0.5 rounded-sm">Create Audio Video</span> button</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/av1.png" alt="Create Audio Video button" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={3}>
                      <li>Click and select a visual component.</li>
                    </ol>
                    <div className="my-4 p-4 border border-orange-900/30 bg-orange-900/10">
                      <p className="text-xs text-orange-400">
                        <strong className="text-orange-500 uppercase tracking-wider">FYI:</strong> This can be either an image file or a video clip file. The video clip will have its existing audio removed and loop for the duration of the added audio file if video file is shorter than the song itself.
                      </p>
                    </div>
                    <div className="my-4 space-y-4">
                      <div className="border border-zinc-800">
                        <img src="/av2.png" alt="Select visual component" className="w-full opacity-80" />
                      </div>
                      <div className="border border-zinc-800">
                        <img src="/av3.png" alt="Visual component selection" className="w-full opacity-80" />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={4}>
                      <li>Click and select an audio component</li>
                    </ol>
                    <div className="my-4 space-y-4">
                      <div className="border border-zinc-800">
                        <img src="/av4.png" alt="Select audio component" className="w-full opacity-80" />
                      </div>
                      <div className="border border-zinc-800">
                        <img src="/av5.png" alt="Audio component selection" className="w-full opacity-80" />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={5}>
                      <li>Once both are done uploading, click <span className="text-white font-bold text-[10px] uppercase tracking-wider bg-zinc-800 px-1 py-0.5 rounded-sm">Create</span></li>
                      <div className="my-4 border border-zinc-800">
                        <img src="/av6.png" alt="Audio video creation" className="w-full opacity-80" />
                      </div>
                      <li>Wait for the audio video to be created.</li>
                    </ol>
                    <div className="mt-4 p-4 border border-orange-900/30 bg-orange-900/10">
                      <p className="text-xs text-orange-400">
                         <strong className="text-orange-500 uppercase tracking-wider">FYI:</strong> There is currently no way to monitor the progress of an audio video's creation due to its resource-intensive nature and variable encoding time. It can take anywhere from 15 minutes to two hours depending on the quality and size of the supplied audio and visual components.
                      </p>
                    </div>
                  </div>
                )}
              </div>

               {/* First Delivery */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("first-delivery")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("first-delivery") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Creating your first delivery to YouTube
                  </span>
                  <ChevronDown className={`h-4 w-4 ${openSections.includes("first-delivery") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("first-delivery") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600">
                      <li>Navigate to the YouTube Deliveries page</li>
                      <li>Click the <span className="text-white font-bold text-[10px] uppercase tracking-wider bg-zinc-800 px-1 py-0.5 rounded-sm">New Delivery</span> button</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery2.png" alt="New Delivery button" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={3}>
                      <li>Select the video you want to deliver to YouTube</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery3.png" alt="Select video to deliver" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={4}>
                      <li>Select if you want to deliver it as a Web Video or as a Music Video</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery4.png" alt="Select delivery type" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={5}>
                      <li>Select if you want to deliver it to YouTube + Content ID, to Content ID Only, or to YouTube Only</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery5.png" alt="Select delivery method" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={6}>
                      <li>Select the channel you want to associate with the video delivery</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery6.png" alt="Select channel" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={7}>
                      <li>Fill out the metadata</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/delivery7.png" alt="Fill out metadata form" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={8}>
                      <li>Click "Deliver" and confirm after double-checking the inputted metadata</li>
                    </ol>
                    <div className="my-4 space-y-4">
                      <div className="border border-zinc-800">
                        <img src="/delivery9.png" alt="Deliver button" className="w-full opacity-80" />
                      </div>
                      <div className="border border-zinc-800">
                        <img src="/delivery8.png" alt="Confirm delivery dialog" className="w-full opacity-80" />
                      </div>
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={9}>
                      <li>Monitor the delivery</li>
                    </ol>
                  </div>
                )}
               </div>

               {/* Monitoring Delivery */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("monitoring-delivery")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("monitoring-delivery") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Monitoring your delivery to YouTube
                  </span>
                   <ChevronDown className={`h-4 w-4 ${openSections.includes("monitoring-delivery") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("monitoring-delivery") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                     <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600">
                      <li>Navigate to the YouTube Deliveries page</li>
                      <li>Examine the "Sent" column</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/monitor1.png" alt="Sent column showing delivery status" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={3}>
                      <li>View the YouTube IDs that YouTube assigns to your video and/or asset in the corresponding column</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/monitor2.png" alt="YouTube IDs column" className="w-full opacity-80" />
                    </div>
                  </div>
                )}
               </div>

               {/* Updating Delivery */}
              <div className="border border-zinc-800 bg-zinc-900/20">
                <button
                  onClick={() => toggleSection("updating-delivery")}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                >
                  <span className={`text-xs font-bold uppercase tracking-widest ${
                    openSections.includes("updating-delivery") ? "text-orange-500" : "text-zinc-400"
                  }`}>
                    Updating your delivery to YouTube
                  </span>
                  <ChevronDown className={`h-4 w-4 ${openSections.includes("updating-delivery") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                </button>
                {openSections.includes("updating-delivery") && (
                  <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                     <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600">
                      <li>Navigate to the YouTube Deliveries page</li>
                      <li>Locate the row of the delivery that you want to update and click "Edit"</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/update1.png" alt="Edit button on delivery row" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={3}>
                      <li>Fill out the metadata</li>
                    </ol>
                    <div className="my-4 border border-zinc-800">
                      <img src="/update2.png" alt="Update metadata form" className="w-full opacity-80" />
                    </div>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={4}>
                      <li>Click "Deliver" and confirm after double-checking the inputted metadata</li>
                    </ol>
                    <div className="my-4 space-y-4">
                        <div className="border border-zinc-800">
                          <img src="/update3.png" alt="Deliver and confirm update" className="w-full opacity-80" />
                        </div>
                        <div className="border border-zinc-800">
                          <img src="/update4.png" alt="Update confirmation" className="w-full opacity-80" />
                        </div>
                    </div>
                     <ol className="list-decimal list-inside space-y-2 text-sm text-zinc-400 leading-relaxed marker:text-zinc-600" start={5}>
                      <li>Monitor the delivery</li>
                    </ol>
                  </div>
                )}
               </div>

            </div>
          )}
        </div>

        {/* FAQS COLUMN */}
        <div className="flex flex-col gap-4">
           <div className="mb-2 pb-2 border-b border-zinc-800">
             <h2 className="text-lg font-bold text-white uppercase tracking-tight flex items-center justify-between">
                <span>FAQs</span>
                <ChevronDown className={`h-5 w-5 text-zinc-600 transition-transform ${openSections.includes("faqs") ? "rotate-180" : ""}`} onClick={() => toggleSection("faqs")} />
             </h2>
           </div>
           
           {openSections.includes("faqs") && (
             <div className="space-y-4">
                {/* Upload to YouTube */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("upload-to-youtube")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("upload-to-youtube") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           Will uploading a video to my Content Library send it to YouTube?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("upload-to-youtube") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("upload-to-youtube") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                           No, this just uploads the video to Matter's own system. You must deliver the video to YouTube explicitly in a separate step. This configuration also helps in case YouTube rejects your video, metadata, or if a technical issue occurs. You won't have to completely re-upload your video to Matter's systems to fix whatever went wrong.
                           </p>
                        </div>
                     )}
                </div>

                {/* Delivery Statuses */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("delivery-statuses")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("delivery-statuses") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           What are the different possible statuses for a video delivery?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("delivery-statuses") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("delivery-statuses") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <ul className="space-y-3 text-sm text-zinc-400 leading-relaxed">
                           <li className="flex gap-2">
                              <span className="text-yellow-500 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Pending</span>
                              <span>Waiting to queue the video delivery</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-yellow-500 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Queued</span>
                              <span>Delivery successfully sent to the task queue and is waiting to be delivered</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-orange-500 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Delivering</span>
                              <span>The video and metadata package are currently being sent to YouTube</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-blue-400 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Delivered</span>
                              <span>The video and metadata package have successfully been sent to YouTube and are being ingested by YouTube's systems</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-emerald-400 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Success</span>
                              <span>The video and its metadata were successfully ingested by YouTube</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-rose-500 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Error</span>
                              <span>A technical error occurred while delivering the video and/or its metadata package to YouTube. Reach out to your partner manager for more help to diagnose what went wrong.</span>
                           </li>
                           <li className="flex gap-2">
                              <span className="text-rose-500 font-bold uppercase text-[10px] tracking-wider min-w-[80px]">Failure</span>
                              <span>YouTube rejected the supplied video and/or metadata for some reason. This status will be accompanied by a message letting you know what went wrong so you can fix it.</span>
                           </li>
                           </ul>
                        </div>
                     )}
                </div>

                {/* Delivery Time */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("delivery-time")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("delivery-time") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           Why is my video taking so long to deliver?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("delivery-time") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("delivery-time") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                           The file size of some videos can make the delivery process run for a long time. Due to technical details of how YouTube accepts deliveries, we can only deliver videos so fast. For this reason, each delivery row on your YouTube Deliveries page shows the file size of the delivered video and the estimated total time the delivery is expected to take. This way, you can have some sort of expectancy of when the video will be delivered.
                           </p>
                        </div>
                     )}
                </div>

                {/* Updating Delivery Type */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("edit-delivery-type")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("edit-delivery-type") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           If I update/edit a delivery, can I change the type or the channel?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("edit-delivery-type") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("edit-delivery-type") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                              No, once the video type details, like whether it's a Music Video or Web Video or delivered to Content ID or YouTube, are set, they cannot be changed on an updated delivery. Once the metadata items shown after clicking the "Edit" button are allowed to be changed.
                           </p>
                        </div>
                     )}
                </div>

                {/* Rename Video */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("rename-video")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("rename-video") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           Why should I rename my video on the Content Library page?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("rename-video") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("rename-video") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                              This is purely for your own convenience within the Matter CMS. The name helps the video be more searchable, recognizable, or trackable if there are different versions.
                           </p>
                        </div>
                     )}
                </div>

                {/* Video Preview */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("video-preview")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("video-preview") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           Why is a preview for my video not available on the Content Library page?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("video-preview") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("video-preview") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                              Some video codecs (i.e. Apple ProRes) are proprietary and protected by the company that created them. The codecs are therefore restricted from being played in some browsers (apart from encoding them with a different codec) due to licensing constraints placed by the company.
                           </p>
                        </div>
                     )}
                </div>
                
                 {/* Takedown */}
                 <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("takedown")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("takedown") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           What does a Takedown do for my video release at YouTube?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("takedown") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("takedown") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                              A Takedown removes the ownership of any YouTube asset that was created via your delivery so that it's no longer active, and it sets your video to "Unlisted" on YouTube so that it's not available any more.
                           </p>
                        </div>
                     )}
                </div>

                {/* Add Channel */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("add-channel")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("add-channel") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           How do I add a YouTube channel that I can deliver to?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("add-channel") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("add-channel") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
                              Your Matter partner manager must give you access to channels. You can see the ones you have the ability to deliver to on the Channels page. Reach out to your Matter partner manager to get a channel added to your account.
                           </p>
                        </div>
                     )}
                </div>

                {/* Audio Video Time */}
                <div className="border border-zinc-800 bg-zinc-900/20">
                     <button
                        onClick={() => toggleSection("audio-video-time")}
                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-900 transition-colors"
                     >
                        <span className={`text-xs font-bold uppercase tracking-widest ${
                           openSections.includes("audio-video-time") ? "text-orange-500" : "text-zinc-400"
                        }`}>
                           Why is my audio video taking so long to create?
                        </span>
                        <ChevronDown className={`h-4 w-4 ${openSections.includes("audio-video-time") ? "text-orange-500 rotate-180" : "text-zinc-600"}`} />
                     </button>
                     {openSections.includes("audio-video-time") && (
                        <div className="px-4 pb-4 pt-2 border-t border-zinc-800 bg-black">
                           <p className="text-sm text-zinc-400 leading-relaxed">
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
  );
}
