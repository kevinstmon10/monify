Pod::Spec.new do |s|
  s.name           = 'AppShortcuts'
  s.version        = '1.0.0'
  s.summary        = 'Resumen para los Atajos de iOS (Siri, app Atajos).'
  s.description    = s.summary
  s.author         = 'Monify'
  s.homepage       = 'https://github.com/kevinstmon10/monify'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
