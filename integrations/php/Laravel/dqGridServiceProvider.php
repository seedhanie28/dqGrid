<?php

namespace dqGrid\Laravel;

use Illuminate\Support\ServiceProvider;
use dqGrid\dqGrid;

class dqGridServiceProvider extends ServiceProvider
{
    public function register()
    {
        $this->app->singleton('dqgrid', function () {
            return new dqGrid([
                'assetPath' => '/vendor/dqgrid',
            ]);
        });
    }

    public function boot()
    {
        if ($this->app->runningInConsole()) {
            $this->publishes([
                __DIR__ . '/../../../dist' => public_path('vendor/dqgrid'),
            ], 'dqgrid-assets');
        }
    }
}
